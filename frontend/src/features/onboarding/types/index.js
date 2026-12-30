/**
 * Contratos de datos del onboarding (JSDoc; el proyecto usa JavaScript + JSX).
 *
 * @typedef {Object} PublicGame
 * @property {number} revision
 * @property {boolean} isReady
 * @property {number} targetPuzzles
 * @property {number} totalPuzzles
 * @property {Array<Object>} puzzles
 * @property {{eventName:string,eventSubtitle:string,logoUrl:string|null}} branding
 * @property {{title:string,text:string,bannerUrl:string|null,links:Array<Object>}} promo
 * @property {{playerId:string,displayName:string,wonAt:string|null}|null} winner
 *
 * @typedef {Object} PlayerSession
 * @property {'player'} role
 * @property {{id:string,nombre:string,apellido:string,displayName:string}} player
 * @property {{puzzleIndex:number,placedPieces:number[],updatedAt:string|null}} progress
 * @property {PublicGame} game
 * @property {Object} leaderboard
 */

export {};
