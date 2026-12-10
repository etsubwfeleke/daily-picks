// Every game on the Games tab. To add one, write a module that exports
// id, name, description, status() and render(), and list it here.

import * as trivia from './trivia.js';

export const GAMES = [trivia];
