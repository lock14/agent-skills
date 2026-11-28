.PHONY: help list setup lint test check install uninstall

SHELL := /bin/bash
AGENT ?= agents
SKILL ?=

help:
	@echo "Targets:"
	@echo "  make list       List all skills in skills/*/"
	@echo "  make setup      Provision mise tools and initialize skill assets"
	@echo "  make lint       Run shellcheck, actionlint, and lint all docs via tw-lint"
	@echo "  make test       Run monorepo installer and skill fixture suites"
	@echo "  make check      Run full lint and test pipeline"
	@echo "  make install    Install skills (AGENT=agents|antigravity|claude|codex|cursor|gemini, SKILL=<name>)"
	@echo "  make uninstall  Uninstall skills (AGENT=agents|..., SKILL=<name>)"

list:
	./bin/skills list

setup:
	./skills/technical-writing/scripts/tw-lint setup
	@for hook in skills/*/scripts/setup; do \
		if [ -x "$$hook" ]; then "$$hook"; fi; \
	done

lint:
	@sh_files=(); \
	for f in bin/* skills/*/scripts/* tests/*.sh; do \
		[ -f "$$f" ] && sh_files+=("$$f"); \
	done; \
	shellcheck "$${sh_files[@]}"
	@if compgen -G ".github/workflows/*.yml" >/dev/null; then \
		actionlint .github/workflows/*.yml; \
	fi
	./skills/technical-writing/scripts/tw-lint docs .

test:
	./tests/run_tests.sh

check: lint test

install:
	@if [ -n "$(SKILL)" ]; then \
		./bin/skills install $(AGENT) --skill "$(SKILL)" --force; \
	else \
		./bin/skills install $(AGENT) --all --force; \
	fi

uninstall:
	@if [ -n "$(SKILL)" ]; then \
		./bin/skills uninstall $(AGENT) --skill "$(SKILL)"; \
	else \
		./bin/skills uninstall $(AGENT) --all; \
	fi
