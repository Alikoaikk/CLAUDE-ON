.PHONY: setup up sync down

DEV_PID_FILE ?= .make-dev.pid
DEV_LOG_FILE ?= .make-dev.log

setup:
	@npm ci

up:
	@nohup npm run dev > "$(DEV_LOG_FILE)" 2>&1 & echo $$! > "$(DEV_PID_FILE)"
	@echo "Dev server started (pid $$(cat "$(DEV_PID_FILE)")). Logs: $(DEV_LOG_FILE)"

sync:
	@npm run sync

down:
	@sh -c 'if [ -f "$(DEV_PID_FILE)" ]; then pid=$$(cat "$(DEV_PID_FILE)"); kill "$$pid" && rm -f "$(DEV_PID_FILE)"; echo "Stopped dev server $$pid"; else echo "No dev server pid file found."; fi'
