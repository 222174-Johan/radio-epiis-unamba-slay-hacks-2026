# Radio EPIIS — SLAY HACKS 2026

[Spanish documentation](README.md)

**Declared individual participant:** Jhosep Emilio Paniagua Ferrel.

**Academic origin:** Radio EPIIS, Group 1 (G1 NOOBMASTER), Human–Computer Interaction, UNAMBA. Original README credits: Jhosep Emilio Paniagua Ferrel and Jeancarlos David Barauna Lucana. The individual submission does not imply exclusive authorship of the pre-existing group project. AI assistance was used during the preparation of the adaptation and documentation.

## Overview

Radio EPIIS is a radio operations and listening platform. Its hackathon adaptation integrates a public AWS deployment, a generative AI recommendation workflow and operational monitoring. Operators can review candidate tracks and approve them before adding them to the AutoDJ queue.

- Public application: https://radio-epiis-unamba.duckdns.org/
- Listening interface: https://radio-epiis-unamba.duckdns.org/escuchar
- AI module (requires staff sign-in): https://radio-epiis-unamba.duckdns.org/ia

## Architecture

AWS EC2 (us-east-2), Ubuntu, Docker Compose, Caddy (TLS), internal Nginx reverse proxy, Astro/Node.js and MySQL 8.4. Google Gemini is called from the server using Interactions API. CloudWatch Agent on EC2 collects Caddy access logs; log metric filters feed the dashboard and 5xx alarm. The database is not published to the Internet.

See [C4 context](docs/C4-context.md), [containers](docs/C4-containers.md), [deployment](docs/DEPLOYMENT_AWS.md) and [ADRs](docs/adr/).

## Evaluation

Twenty live requests were evaluated using the demonstration database. Both methods received the same candidate pool.

| Metric | Deterministic baseline | Gemini 3.5 Flash-Lite |
| --- | ---: | ---: |
| Passed cases | 15/20 | 19/20 |
| Operational compliance | 75% | 95% |
| Mean latency (ms) | 1.209 | 1688.219 |
| P95 latency (ms) | 1.604 | 1837.74 |
| Estimated API cost (USD) | 0 | 0.0370213 |

The estimated API cost covers reported usage from 19 cases, not a billing statement. One Gemini case failed and was retained. Results measure the specified operational criteria, not universal semantic accuracy, listener satisfaction or musical preference. Demonstration data is synthetic.

## Reproduction and security

See [Spanish setup instructions](README.md), [AWS deployment notes](docs/DEPLOYMENT_AWS.md), and [evaluation methodology](docs/IA_VALIDACION.md). The application uses environment variables for secrets; never commit an actual `.env`, API key, private key, or production database export. CloudWatch's 5xx alarm treats missing data as non-breaching; a complete outage is not necessarily detected by this alarm.

## Project history and rights

See the [DEVLOG](docs/DEVLOG.md), [security checklist](docs/SECURITY_RELEASE_CHECKLIST.md) and [licensing and attribution notes](docs/LICENCIAS_Y_ATRIBUCIONES.md). No open-source license is implied by these documents. Confirm authorization and third-party asset rights before public redistribution.
