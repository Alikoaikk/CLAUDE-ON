# Claude-ON — project tasks.
#
# `make up` starts the dev server in the background and waits until it actually
# answers on the port; `make down` stops it and its children. Everything else
# here is a thin wrapper over the npm scripts in CLAUDE.md — the Makefile is a
# convenience, never the source of truth for how the project builds.
#
# Override the port with:  make up PORT=5180

SHELL := /bin/bash
.DEFAULT_GOAL := help

PORT      ?= 5173
RUN_DIR   := .run
# Per-port state, so `make up PORT=5180` doesn't mistake a server already
# running on 5173 for its own and refuse to start.
PID_FILE  := $(RUN_DIR)/dev-$(PORT).pid
LOG_FILE  := $(RUN_DIR)/dev-$(PORT).log
URL       := http://localhost:$(PORT)
BOOT_WAIT := 90

# Shell test for "a dev server we started is still alive". Inlined rather than
# made a target: a failing sub-make prints its own error noise, and every recipe
# line is a separate shell, so `exit` in one line cannot stop the next. Anything
# that branches on this has to live in ONE continued shell block.
#
# The braces matter. Without them `! test -f F && kill -0 …` binds the `!` to the
# first command only, so a missing PID file still runs the `kill`.
RUNNING = { test -f $(PID_FILE) && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; }

# True when *anything* is listening on the port. Pure bash, no ss/lsof needed.
# Without this check `up` can report ready against a stranger's server while our
# own dev process is dying of EADDRINUSE.
#
# It probes `localhost`, not `127.0.0.1`: Vite binds to IPv6 `[::1]`, so an
# IPv4-only probe reports "free" against a server that is plainly running.
PORT_BUSY = (exec 3<>/dev/tcp/localhost/$(PORT)) 2>/dev/null

.PHONY: help up down restart status logs dev install build check typecheck lint test import-content sync clean reset

## ── Running ──────────────────────────────────────────────────────────────

help: ## Show this help
	@echo "Claude-ON — available targets:"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'
	@echo
	@echo "  Port defaults to $(PORT); override with 'make up PORT=5180'."
	@echo "  The content editor is at $(URL)/admin (needs ADMIN_PASSWORD in .env.local)."

# `set -m` before the background job is what makes it a process-group leader, so
# `down` can signal the whole tree (`kill -TERM -$$pid`) and never orphan a vite
# child holding the port. The design's `setsid` does the same thing, but macOS
# has no setsid — bash's own job control is the portable equivalent.
up: node_modules ## Start the dev server in the background, wait until it answers
	@mkdir -p $(RUN_DIR); \
	if $(RUNNING); then \
		echo "Already running (pid $$(cat $(PID_FILE))) on $(URL)"; \
		exit 0; \
	fi; \
	rm -f $(PID_FILE); \
	if $(PORT_BUSY); then \
		echo "Port $(PORT) is already in use by a process we did not start."; \
		echo "Free it, or pick another:  make up PORT=5180"; \
		exit 1; \
	fi; \
	echo "Starting dev server on port $(PORT)…"; \
	set -m; \
	bash -c 'echo $$$$ > $(PID_FILE); exec npm run dev -- --port $(PORT)' \
		> $(LOG_FILE) 2>&1 < /dev/null & \
	set +m; \
	for i in $$(seq 1 $(BOOT_WAIT)); do \
		if [ -f $(PID_FILE) ] && ! kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
			echo "Dev server exited during startup:"; echo; \
			tail -n 25 $(LOG_FILE); rm -f $(PID_FILE); exit 1; \
		fi; \
		if curl -sfo /dev/null $(URL); then \
			echo "Ready on $(URL)  (pid $$(cat $(PID_FILE)), logs: make logs)"; \
			exit 0; \
		fi; \
		sleep 1; \
	done; \
	echo "Did not answer on $(URL) within $(BOOT_WAIT)s. Last output:"; echo; \
	tail -n 25 $(LOG_FILE); exit 1

down: ## Stop the dev server and its children
	@if ! $(RUNNING); then \
		echo "Not running."; rm -f $(PID_FILE); exit 0; \
	fi; \
	pid=$$(cat $(PID_FILE)); \
	echo "Stopping dev server (pid $$pid)…"; \
	kill -TERM -$$pid 2>/dev/null || kill -TERM $$pid 2>/dev/null || true; \
	for i in $$(seq 1 15); do \
		kill -0 $$pid 2>/dev/null || break; \
		sleep 1; \
	done; \
	if kill -0 $$pid 2>/dev/null; then \
		echo "Still up after 15s — sending KILL."; \
		kill -KILL -$$pid 2>/dev/null || kill -KILL $$pid 2>/dev/null || true; \
	fi; \
	rm -f $(PID_FILE); \
	echo "Stopped."

restart: ## Restart the dev server
	@$(MAKE) --no-print-directory down
	@$(MAKE) --no-print-directory up

status: ## Report whether the dev server is up
	@if $(RUNNING); then \
		echo "Running — pid $$(cat $(PID_FILE)), $(URL)"; \
	else \
		echo "Stopped."; \
	fi

logs: ## Follow the dev server log
	@test -f $(LOG_FILE) || { echo "No log yet — run 'make up' first."; exit 1; }
	@tail -f $(LOG_FILE)

dev: node_modules ## Run the dev server in the foreground (Ctrl-C to quit)
	@npm run dev -- --port $(PORT)

## ── Checks & build ───────────────────────────────────────────────────────

check: typecheck lint test build ## Run everything CI would (must pass before deploy)
	@echo "All checks passed."

typecheck: node_modules ## tsc -b
	@npx tsc -b

lint: node_modules ## eslint
	@npm run lint

test: node_modules ## vitest — the content pipeline
	@npm run test

build: node_modules ## Production build
	@npm run build

install: node_modules ## Install dependencies

node_modules: package.json package-lock.json
	@echo "Installing dependencies…"
	@npm install
	@touch node_modules

## ── Content ──────────────────────────────────────────────────────────────

import-content: node_modules ## Re-import the Notion snapshot into content/ (--force to replace)
	@npm run import-content

sync: node_modules ## Refresh the Notion snapshot (retired; the CMS is the source of truth)
	@npm run sync

## ── Housekeeping ─────────────────────────────────────────────────────────

clean: ## Remove build output and run state (keeps node_modules)
	@$(MAKE) --no-print-directory down
	@rm -rf dist $(RUN_DIR)
	@echo "Cleaned dist and $(RUN_DIR)."

reset: clean ## Clean, then reinstall dependencies from scratch
	@rm -rf node_modules
	@$(MAKE) --no-print-directory install
