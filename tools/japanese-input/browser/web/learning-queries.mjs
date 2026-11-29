// A refresh replaces WASM's cached candidate pools. Retain the queries that produced
// visible choices so a later click can still be validated by the real engine.
export class LearningQueries {
  generation = 0;
  readings = new Map();
  refreshed() {
    this.generation++;
  }
  run(request, convert) {
    if (request.op === 'learn') this.restore(request.reading, convert);
    const result = convert(request);
    if (result.error) return result;
    if (request.op === 'resetLearning') this.readings.clear();
    else if (request.op !== 'learn') this.remember(request);
    return result;
  }
  remember(request) {
    const previous = this.readings.get(request.reading) ?? [];
    this.readings.delete(request.reading);
    this.readings.set(request.reading, [
      ...previous.slice(-1),
      {
        request,
        generation: this.generation,
      },
    ]);
    if (this.readings.size > 8) this.readings.delete(this.readings.keys().next().value);
  }
  restore(reading, convert) {
    for (const query of this.readings.get(reading) ?? []) {
      if (query.generation === this.generation) continue;
      const result = convert(query.request);
      if (result.error) throw Error(result.error);
      query.generation = this.generation;
    }
  }
}
