.DEFAULT_GOAL := help
.PHONY: help install dev build start lint typecheck test check ci

help:
	@printf '%s\n' 'LotGate | make <target>' \
		'  install    Install dependencies from pnpm-lock.yaml' \
		'  dev        Start the Next.js development server' \
		'  build      Create the production build' \
		'  start      Serve the production build locally' \
		'  lint       Run ESLint' \
		'  typecheck  Check TypeScript types' \
		'  test       Run Vitest once' \
		'  check      Run lint, typecheck and tests' \
		'  ci         Run checks, then build for production'

install:
	pnpm install --frozen-lockfile

dev build start lint typecheck test:
	pnpm run $@

check: lint typecheck test

ci: check
	pnpm run build
