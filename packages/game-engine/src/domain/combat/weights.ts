// A binary sum tree. Leaves correspond to stacks, never individual ships.
export class Weights {
  private sums: Float64Array
  private size = 1
  constructor(weights: number[]) {
    while (this.size < weights.length) {
      this.size *= 2
    }
    this.sums = new Float64Array(2 * this.size)
    this.sums.set(weights, this.size)
    for (let i = this.size - 1; i > 0; i--) {
      this.sums[i] = this.sums[2 * i] + this.sums[2 * i + 1]
    }
  }
  get total() {
    return this.sums[1]
  }
  remove(index: number, weight: number) {
    for (let i = index + this.size; i > 0; i = Math.floor(i / 2)) {
      this.sums[i] -= weight
    }
  }
  before(end: number) {
    if (end === this.size) {
      return this.total
    }
    let result = 0
    for (let i = this.size + end; i > 1; i = Math.floor(i / 2)) {
      if (i % 2) {
        result += this.sums[i - 1]
      }
    }
    return result
  }
  pick(offset: number) {
    let i = 1
    while (i < this.size) {
      i *= 2
      if (offset >= this.sums[i]) {
        offset -= this.sums[i]
        i++
      }
    }
    return i - this.size
  }
}
