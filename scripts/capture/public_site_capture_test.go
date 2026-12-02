package api_test

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"google.golang.org/protobuf/proto"
	"google.golang.org/protobuf/types/known/timestamppb"
	"robin/internal/agent"
	"robin/internal/api"
	"robin/internal/db/webdb/webtest"
	v1 "robin/internal/gen/robin/v1"
	"robin/internal/store"
)

// Website captures only: real SPA/components, fresh throwaway database,
// synthetic inputs, no vendor model, provider connection or executable gate.
func TestPublicSiteCapture(t *testing.T) {
	chrome, script := os.Getenv("ROBIN_CHROME"), os.Getenv("ROBIN_SITE_CAPTURE_SCRIPT")
	if chrome == "" || script == "" {
		t.Skip("optional synthetic public site capture")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 180*time.Second)
	defer cancel()
	db, err := store.Open(ctx, filepath.Join(t.TempDir(), "site.db"), store.DefaultOptions())
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	now := time.Now().UTC()
	uid := func(i int) string { return fmt.Sprintf("01K%023d", i) }
	conv := uid(1)
	_, err = db.CreateConversation(ctx, conv, now)
	check(err)
	fact, err := db.ProposeFact(ctx, "passport.expiry", "2027-06-14", "You shared the expiry date in chat.", "", "", now)
	check(err)
	_, err = db.ProposePerson(ctx, store.PersonChange{Name: "Morgan Example", AddAddress: "morgan@example.test", Reason: "The installer for the studio refit."}, now)
	check(err)
	zone, _ := time.LoadLocation("Europe/London")
	tomorrow := now.In(zone).AddDate(0, 0, 1).Format("2006-01-02")
	reminder, err := db.PutReminder(ctx, &v1.Reminder{Id: uid(2), Text: "Send the studio measurements to Morgan", At: tomorrow + "T09:00", Zone: zone.String()}, now)
	check(err)
	scenes := []struct {
		question, answer, tool string
		card                   *v1.ReadCard
	}{
		{"Anything I should check before my Australia trip?", "Your passport expires within six months of you leaving for Australia.\n\n- **Departure:** 18 March 2027\n- **Passport expires:** 14 June 2027\n\nThat leaves under three months of validity after departure. Check your airline and destination’s requirements before travelling.", "query_calendar", &v1.ReadCard{Title: "Australia trip · passport check", Summary: "Departure 18 March 2027 · passport expires 14 June 2027", Detail: "The itinerary and passport expiry date in this example are synthetic."}},
		{"Will I need a jacket this weekend?", "Yes—Saturday looks bright but cool. Sunday is warmer, with some cloud.", "weather", &v1.ReadCard{Title: "Weekend weather", Weather: &v1.WeatherCard{Place: "London, United Kingdom", Zone: zone.String(), Days: []*v1.WeatherDay{
			{Date: "2026-12-05", Condition: "clear", Description: "Clear", High: proto.Float64(12), Low: proto.Float64(5), RainChance: proto.Uint32(5), WindKmh: proto.Float64(11)},
			{Date: "2026-12-06", Condition: "partly_cloudy", Description: "Partly cloudy", High: proto.Float64(14), Low: proto.Float64(7), RainChance: proto.Uint32(10), WindKmh: proto.Float64(9)},
		}}}},
		{"Remind me tomorrow at 9 to send Morgan the measurements.", "I’ll remind you tomorrow at 09:00.", "schedule_reminder", &v1.ReadCard{ReminderId: reminder.Id}},
		{"My passport expires on 14 June 2027. Remember that.", "Save this and I can use it when you ask about travel documents.", "propose_fact", &v1.ReadCard{FactProposalId: fact.Id}},
		{"Can you call my consulate and arrange a passport-renewal appointment?", "Here’s the brief. The call waits for your approval.", "propose_call", &v1.ReadCard{GateProposal: uid(3) + ".1"}},
	}
	seed := func(i int) error {
		scene := scenes[i]
		at := now.Add(time.Duration(i-len(scenes)) * time.Minute)
		turn := uid(10 + i*10)
		if _, _, err := db.BeginTurn(ctx, turn, conv, scene.question, uid(11+i*10), 0, at); err != nil {
			return err
		}
		if err := db.AppendChatBlock(ctx, &v1.ChatBlock{Id: uid(14 + i*10), ConversationId: conv, TurnId: turn, Kind: v1.ChatBlockKind_CHAT_BLOCK_TOOL_CALL, ToolName: "mcp__robin__" + scene.tool, ToolCallId: "synthetic-read", CreatedAt: timestamppb.New(at)}); err != nil {
			return err
		}
		if err := db.AppendChatBlock(ctx, &v1.ChatBlock{Id: uid(12 + i*10), ConversationId: conv, TurnId: turn, Kind: v1.ChatBlockKind_CHAT_BLOCK_TOOL_RESULT, ToolName: "mcp__robin__" + scene.tool, Cards: []*v1.ReadCard{scene.card}, CreatedAt: timestamppb.New(at.Add(time.Second))}); err != nil {
			return err
		}
		if err := db.AppendChatBlock(ctx, &v1.ChatBlock{Id: uid(13 + i*10), ConversationId: conv, TurnId: turn, Kind: v1.ChatBlockKind_CHAT_BLOCK_TEXT, Text: scene.answer, CreatedAt: timestamppb.New(at.Add(2 * time.Second))}); err != nil {
			return err
		}
		return db.FinishTurn(ctx, turn, "complete", 0, "", at.Add(3*time.Second))
	}
	// This finding is unsolicited: no owner turn or prompt exists at capture.
	check(db.PutNotice(ctx, &v1.Notice{Id: uid(5), Source: "finding", SourceRef: uid(5), CardKind: "travel", Tier: v1.Tier_TIER_BATCH, OwnerAttention: true, Title: "Renew your passport before your Australia trip", Body: "Your 18 March departure includes a hotel night in Singapore. I checked its entry rules: six months’ passport validity is required. Yours expires on 14 June.", Detail: "I can call your consulate to arrange renewal. About 25 min by car; allow 40 min in morning traffic.", Link: "/?view=inbox", Links: []*v1.NoticeLink{{Label: "Review the call", Link: "/?view=inbox"}}, CreatedAt: timestamppb.New(now.Add(-10 * time.Minute))}, now))
	// Actual source records for the graph, never a hand-drawn or mocked graph.
	check(db.PutAccount(ctx, &v1.Account{Id: uid(100), Provider: v1.Provider_PROVIDER_FASTMAIL, DefaultContext: v1.Context_CONTEXT_PERSONAL}))
	check(db.PutIdentity(ctx, &v1.Identity{Id: uid(101), AccountId: uid(100), Address: "you@example.test"}))
	check(db.ApplySync(ctx, store.SyncBatch{AccountID: uid(100), Source: "site-fixture", NextCursor: "one", Threads: []*v1.Thread{{Id: uid(102), AccountId: uid(100), ProviderId: "australia", Context: v1.Context_CONTEXT_PERSONAL}, {Id: uid(103), AccountId: uid(100), ProviderId: "studio", Context: v1.Context_CONTEXT_PERSONAL}}, Messages: []*v1.Message{
		{Id: uid(104), AccountId: uid(100), ThreadId: uid(102), ProviderId: "australia-itinerary", Subject: "Australia trip · itinerary", InSent: true, ReceivedAt: timestamppb.New(now), Source: &v1.MailSnapshot{From: []*v1.MailAddress{{Email: "you@example.test"}}, To: []*v1.MailAddress{{Name: "Avery Example", Email: "avery@example.test"}}, TextBody: proto.String("Synthetic itinerary: departure 18 March, hotel night in Singapore, then Australia.")}},
		{Id: uid(105), AccountId: uid(100), ThreadId: uid(103), ProviderId: "studio-plans", Subject: "Studio refit · plans", InSent: true, ReceivedAt: timestamppb.New(now), Source: &v1.MailSnapshot{From: []*v1.MailAddress{{Email: "you@example.test"}}, To: []*v1.MailAddress{{Name: "Morgan Example", Email: "morgan@example.test"}}, TextBody: proto.String("Synthetic studio plans.")}},
	}}))
	for _, domain := range []struct {
		name string
		rows []map[string]string
	}{
		{"POSITIONS", []map[string]string{{"Company Name": "Example Studio", "Title": "Designer", "Started On": "2024"}, {"Company Name": "Northwind Foundation", "Title": "Volunteer", "Started On": "2025"}}},
		{"EDUCATION", []map[string]string{{"School Name": "Example University", "Degree Name": "Design", "Start Date": "2016", "End Date": "2019"}}},
		{"CONNECTIONS", []map[string]string{{"First Name": "Morgan", "Last Name": "Example", "URL": "https://linkedin.com/in/synthetic-morgan", "Company": "Example Studio", "Position": "Installer"}, {"First Name": "Avery", "Last Name": "Example", "URL": "https://linkedin.com/in/synthetic-avery", "Company": "Northwind Foundation", "Position": "Coordinator"}}},
	} {
		_, err = db.ApplyLinkedInDomain(ctx, domain.name, domain.rows, true, now)
		check(err)
	}
	from, to := now.AddDate(0, 0, -1), now.AddDate(0, 6, 0)
	calendar := store.CalendarBatch{AccountID: uid(100), Source: "calendar", NextCursor: "one", Collections: []*v1.CalendarCollection{{Href: "https://calendar.example.test/personal/"}}, FullCollections: []string{"https://calendar.example.test/personal/"}, Occurrences: map[string][]*v1.CalendarOccurrence{}, Events: map[string][]*v1.CalendarEvent{}, From: from, To: to, Now: now}
	for i, title := range []string{"Australia trip", "Studio planning"} {
		object := uid(110 + i)
		start := now.AddDate(0, 0, 20+i*10)
		if i == 0 {
			start = time.Date(2027, 3, 18, 10, 0, 0, 0, time.UTC)
		}
		calendar.Objects = append(calendar.Objects, &v1.CalendarObject{Id: object, AccountId: uid(100), CollectionHref: "https://calendar.example.test/personal/", Href: fmt.Sprintf("https://calendar.example.test/personal/%d.ics", i), Etag: "one", Icalendar: "synthetic"})
		occ := &v1.CalendarOccurrence{Id: uid(120 + i), ObjectId: object, Uid: fmt.Sprintf("event-%d", i), RecurrenceKey: "single", Summary: title, Start: timestamppb.New(start), End: timestamppb.New(start.Add(time.Hour))}
		calendar.Occurrences[object] = []*v1.CalendarOccurrence{occ}
		calendar.Events[object] = []*v1.CalendarEvent{{Event: occ}}
	}
	check(db.ApplyCalendarSync(ctx, calendar))
	var once sync.Once
	var seedErr error
	chat, err := agent.New(ctx, webtest.Open(t, db), &browserModel{release: make(chan struct{})}, agent.DefaultOptions())
	check(err)
	defer chat.Close()
	access := api.Access{Store: webtest.Open(t, db), Host: "robin.example.test:8443", Proxy: netip.MustParseAddr("192.0.2.1"), Now: time.Now}
	token := strings.Repeat("ab", 32)
	hash := sha256.Sum256([]byte(token))
	check(db.SetPairingCode(ctx, "123456", now.Add(time.Hour)))
	check(db.RedeemPairing(ctx, "123456", uid(4), "Website fixture", hash[:], now, now.Add(time.Hour)))
	handler, err := api.Routes(access, chat, "../../web/dist", api.NewOperations(webtest.Open(t, db)), api.NewCards(webtest.Open(t, db)), api.NewFacts(webtest.Open(t, db)), api.NewPeople(webtest.Open(t, db)), api.NewInbox(webtest.Open(t, db), zone), api.NewReminders(webtest.Open(t, db)), &api.Graph{Store: webtest.Open(t, db)})
	check(err)
	rendering := map[string]any{"id": uid(3), "version": 1, "kind": "place_call", "tier": "approve", "payload_hash": strings.Repeat("a", 64), "risk_flags": []string{}, "decision": "pending", "place_call": map[string]any{"to": "+1 202 555 0144", "business": "Example Consulate", "language": "en", "goal": "Arrange a passport-renewal appointment before 18 March.", "must_not": []string{"Pay any fees."}, "max_minutes": 3}}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Robin-Test-Fixture", "synthetic")
		if r.URL.Path == "/fixture/gallery" && r.Method == "POST" {
			once.Do(func() {
				for i := 1; i < len(scenes); i++ {
					if seedErr = seed(i); seedErr != nil {
						return
					}
				}
			})
			if seedErr != nil {
				http.Error(w, "synthetic scene seed failed", 500)
				return
			}
			w.WriteHeader(204)
			return
		}

		if r.URL.Path == "/fixture/scenarios" && r.Method == "POST" {
			var samples []struct{ Title, Body, Detail, Kind, Action string }
			raw, e := os.ReadFile(os.Getenv("ROBIN_SITE_SCENARIOS"))
			if e == nil {
				e = json.Unmarshal(raw, &samples)
			}
			if e != nil || len(samples) != 8 {
				http.Error(w, "scenario fixture input", 500)
				return
			}
			for i, sample := range samples[1:] {
				e = db.PutNotice(ctx, &v1.Notice{Id: uid(200 + i), Source: "finding", SourceRef: uid(200 + i), CardKind: sample.Kind, Tier: v1.Tier_TIER_BATCH, OwnerAttention: true, Title: sample.Title, Body: sample.Body, Detail: sample.Detail, Link: "/?view=inbox", Links: []*v1.NoticeLink{{Label: sample.Action, Link: "/?view=inbox"}}, CreatedAt: timestamppb.New(now.Add(-9*time.Minute + time.Duration(i)*time.Second))}, now)
				if e != nil {
					http.Error(w, "scenario seed", 500)
					return
				}
			}
			w.WriteHeader(204)
			return
		}
		// Read-only, test-local gate rendering. No gate/actuator is connected.
		if strings.HasPrefix(r.URL.Path, "/gate/") {
			if r.Method != "GET" {
				http.Error(w, "fixture is read-only", http.StatusForbidden)
				return
			}
			if r.URL.Path == "/gate/events" {
				w.Header().Set("Content-Type", "text/event-stream")
				w.WriteHeader(200)
				if f, ok := w.(http.Flusher); ok {
					f.Flush()
				}
				<-r.Context().Done()
				return
			}
			w.Header().Set("Content-Type", "application/json")
			if r.URL.Path == "/gate/pending" {
				_ = json.NewEncoder(w).Encode(map[string]any{"proposals": []any{map[string]any{"id": uid(3), "version": 1, "kind": "place_call", "tier": "approve", "created_at": now.Format(time.RFC3339)}}})
				return
			}
			if r.URL.Path == "/gate/proposals/"+uid(3)+"/1" {
				_ = json.NewEncoder(w).Encode(rendering)
				return
			}
			http.NotFound(w, r)
			return
		}
		r.AddCookie(&http.Cookie{Name: api.CookieName, Value: token})
		handler.ServeHTTP(w, r)
	}))
	defer server.Close()
	out, err := exec.CommandContext(ctx, "node", script, server.URL, chrome).CombinedOutput()
	if err != nil {
		t.Fatalf("capture: %v\n%s", err, out)
	}
	t.Log(strings.TrimSpace(string(out)))
}
