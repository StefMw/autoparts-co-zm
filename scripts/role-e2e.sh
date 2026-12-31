#!/bin/bash
# Login as a role, capture dashboard top/bottom screenshots + hydration state.
# Usage: role-e2e.sh <email> <slug>
set -e
EMAIL="$1"; SLUG="$2"
BASE=http://127.0.0.1:3111

agent-browser cookies clear >/dev/null 2>&1
agent-browser open "$BASE/login" >/dev/null 2>&1
sleep 1
# Fill login form (fresh refs each time)
REFS=$(agent-browser snapshot -i -c 2>/dev/null)
EMAIL_REF=$(echo "$REFS" | rg -o 'textbox "you@example.com" \[required, ref=(\w+)\]' -r '$1' | head -1)
PASS_REF=$(echo "$REFS" | rg -o 'textbox "Your password" \[required, ref=(\w+)\]' -r '$1' | head -1)
BTN_REF=$(echo "$REFS" | rg -o 'button "Sign in" \[ref=(\w+)\]' -r '$1' | head -1)
agent-browser fill "@$EMAIL_REF" "$EMAIL" >/dev/null
agent-browser fill "@$PASS_REF" 'Demo#Pass2026!' >/dev/null
agent-browser click "@$BTN_REF" >/dev/null
sleep 3
URL=$(agent-browser get url)
echo "== $SLUG logged in -> $URL"
BODY=$(agent-browser eval "document.body.className")
ERRS=$(agent-browser errors 2>/dev/null | head -3)
echo "body: $BODY"
[ -n "$ERRS" ] && echo "PAGE ERRORS: $ERRS"
agent-browser set viewport 390 844 >/dev/null
agent-browser screenshot "/tmp/shots/$SLUG-top.png" >/dev/null
agent-browser scroll down 900 >/dev/null; sleep 1
agent-browser screenshot "/tmp/shots/$SLUG-mid.png" >/dev/null
agent-browser scroll down 900 >/dev/null; sleep 1
agent-browser screenshot "/tmp/shots/$SLUG-bottom.png" >/dev/null
agent-browser scroll up 3000 >/dev/null
echo "shots saved"
