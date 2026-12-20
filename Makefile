# Start here: `make setup` once, then `make dev`. `make help` lists every target.

.PHONY: help setup install hooks dev build fmt fmt-check oxlint-check typecheck lint test e2e precommit hooks-run clean

# Uses make's default POSIX shell. Do not set SHELL := bash: under MSYS2 make on Windows a
# bare `bash` can resolve to WSL's bash.exe, which cannot run Windows Node shims.
.DEFAULT_GOAL := help

# On Windows, call npm.cmd: the plain npm script runs "env bash", which from PowerShell finds
# WSL's bash.exe and fails with "No such file or directory".
NPM := npm
ifeq ($(OS),Windows_NT)
NPM := npm.cmd
endif

help: ## List targets
	@grep -E '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-13s %s\n", $$1, $$2}'

setup: install hooks ## One-time setup: dependencies and Git hooks

install: ## Install dependencies from the lockfile
	$(NPM) ci

hooks: ## Install the pre-commit git hook
	pre-commit install

dev: ## Run the game with hot reload
	$(NPM) run dev

build: ## Production build into dist/
	$(NPM) run build

fmt: ## Format with Prettier (rewrites files)
	$(NPM) run format

fmt-check: ## Check formatting without rewriting
	$(NPM) run format:check

oxlint-check: ## Run oxlint
	$(NPM) run lint

typecheck: ## Type-check
	$(NPM) run typecheck

lint: oxlint-check typecheck ## oxlint and type-check

test: ## Run the unit tests
	$(NPM) test

e2e: ## Run the browser test (first: npx playwright install chromium)
	$(NPM) run e2e

# The same checks CI runs, in read-only form.
precommit: fmt-check lint test ## CI-parity checks: formatting, lint, types and tests

hooks-run: ## Run every pre-commit hook on all files (some rewrite files)
	pre-commit run --all-files

# Deletes regenerable output only. Never node_modules or package-lock.json.
clean: ## Delete build and test output
	rm -rf dist coverage test-results playwright-report
