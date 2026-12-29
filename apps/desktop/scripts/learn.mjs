// Hands Learn's questions (src/learn) to the builder of the web's pages (`bible build-pages`), as
// JSON at the path given.
import { writeFileSync } from "node:fs";
import { QUESTIONS } from "../src/learn/questions.ts";

writeFileSync(process.argv[2], JSON.stringify(QUESTIONS));
