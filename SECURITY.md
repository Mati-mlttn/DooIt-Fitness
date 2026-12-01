# Security policy

## Supported versions

This is a source-available snapshot, not a maintained public release. Security
fixes are applied in the private development repository and may land here
later. Assume only the latest commit is relevant.

## Reporting a vulnerability

Please do **not** open a public issue for security problems.

Send a private report to **matiusalcaino.dev@gmail.com** with:

- a description of the issue and its impact;
- the affected files or screens (if known);
- reproduction steps or a proof of concept;
- any suggested fix.

You will receive an acknowledgement when the report is reviewed. Please allow
reasonable time for a fix before any public disclosure.

## Scope

This project stores user data locally on the device. Reports of interest include:

- leaked credentials or personal data;
- unsafe backup import/restore behavior;
- path traversal or arbitrary file access;
- injection or remote code execution;
- unintended network transmission of user data.

## Repository hygiene

- No `.env` files, API keys, tokens or store credentials are committed.
- Local data is kept in AsyncStorage on the device.
- Exercise media is loaded from a configurable CDN placeholder in this snapshot.

If you find a secret in the repository or its history, treat it as compromised
and report it privately instead of opening an issue.
