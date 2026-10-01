# Architecture rules

- Document generation receives normalized company/ride DTOs; database lookups and one-time geocoding stay in `documentData.ts` so PDF layout remains deterministic and testable.