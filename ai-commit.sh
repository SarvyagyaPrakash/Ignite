#!/bin/bash
# Usage: ./ai-commit.sh WHO "type: summary" "details"
A="Co-authored-by: Antigravity <antigravity@ai.invalid>"
C="Co-authored-by: Claude <claude@ai.invalid>"
case "$1" in
  both) who="$A"$'\n'"$C" ;;
  antigravity) who="$A" ;;
  claude) who="$C" ;;
  none) who="" ;;
  *) echo "Start with: both, antigravity, claude or none"; exit 1 ;;
esac
msg="$2"$'\n\n'"$3"
[ -n "$who" ] && msg="$msg"$'\n\n\n'"$who"
git commit --cleanup=verbatim -m "$msg"
