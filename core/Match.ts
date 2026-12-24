import type { RoundState } from './RoundState'

export type Standing = { seat:number; total:number; place:number }

/** Scores for a run of rounds with the same players. Returning to the lobby starts a new match. */
export class Match {
  private totals = new Map<number,number>()
  played = 0
  constructor(readonly length:number) {}
  get finished() { return this.played >= this.length }
  /** Add a finished round once and share the totals with its private phone views. */
  record(round:RoundState) {
    if (round.phase !== 'result' || round.standings) return
    this.played++
    const points = round.points()
    for (const p of round.players)
      this.totals.set(p.number,(this.totals.get(p.number) ?? 0)+points.get(p.number)!)
    round.standings = this.standings()
    round.final = this.finished
  }
  /** Best first. Equal totals share a place, so 5, 5, 3 is 1st, 1st, 3rd. */
  standings():Standing[] {
    const rows = [...this.totals].sort((a,b) => b[1]-a[1] || a[0]-b[0])
    return rows.map(([seat,total]) => ({seat,total,place:1+rows.filter(r => r[1] > total).length}))
  }
}
