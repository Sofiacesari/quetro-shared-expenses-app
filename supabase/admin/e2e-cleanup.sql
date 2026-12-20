-- Removes every account the end-to-end tests created (and, with them, their groups).
-- Run in the dev project's SQL editor after `npm run e2e`. Never needed on prod.
delete from auth.users where email like 'e2e-%@quetro.test';
