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
		{"Can you call the repair shop and ask if the part is in stock?", "Here’s the brief. The call waits for your approval.", "propose_call", &v1.ReadCard{GateProposal: uid(3) + ".1"}},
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
	check(seed(0))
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
	handler, err := api.Routes(access, chat, "../../web/dist", api.NewOperations(webtest.Open(t, db)), api.NewCards(webtest.Open(t, db)), api.NewFacts(webtest.Open(t, db)), api.NewPeople(webtest.Open(t, db)), api.NewInbox(webtest.Open(t, db), zone), api.NewReminders(webtest.Open(t, db)))
	check(err)
	rendering := map[string]any{"id": uid(3), "version": 1, "kind": "place_call", "tier": "approve", "payload_hash": strings.Repeat("a", 64), "risk_flags": []string{}, "decision": "pending", "place_call": map[string]any{"to": "+1 202 555 0144", "business": "Example Repair Shop", "language": "en", "goal": "Ask whether the replacement part is in stock and what it costs.", "must_not": []string{"Order or reserve anything.", "Share your name or contact details."}, "max_minutes": 3}}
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
				_ = json.NewEncoder(w).Encode(map[string]any{"proposals": []any{}})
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
