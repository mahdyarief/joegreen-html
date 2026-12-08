// Mock only: reuse staged rows when saving instead of copying the catalogue into browser storage.
export function snapshotChanges({ arrays, objects, maps }) {
  const seedArrays = Object.fromEntries(Object.entries(arrays).map(([name, rows]) => {
    const encoded = rows.map(row => JSON.stringify(row));
    return [name, { encoded, index: new Map(encoded.map((row, i) => [row, i])) }];
  }));
  const encode = entries => Object.fromEntries(Object.entries(entries).map(([name, value]) => [name, JSON.stringify(value)]));
  const seedObjects = encode(objects);
  const seedMaps = encode(maps);

  function changedEntries(entries, seed) {
    return Object.fromEntries(Object.entries(entries).filter(([name, value]) => JSON.stringify(value) !== seed[name]));
  }

  function expandEntries(changed, seed) {
    return Object.fromEntries(Object.entries(seed).map(([name, value]) => [name,
      Object.hasOwn(changed, name) ? changed[name] : JSON.parse(value),
    ]));
  }

  return {
    diff(snapshot) {
      const changedArrays = {};
      for (const [name, rows] of Object.entries(snapshot.arrays)) {
        const { encoded, index } = seedArrays[name];
        const references = rows.map(row => index.get(JSON.stringify(row)) ?? row);
        if (references.length !== encoded.length || references.some((row, i) => row !== i)) {
          changedArrays[name] = references;
        }
      }
      return { arrays: changedArrays, objects: changedEntries(snapshot.objects, seedObjects), maps: changedEntries(snapshot.maps, seedMaps) };
    },
    expand({ arrays: changedArrays = {}, objects: changedObjects = {}, maps: changedMaps = {} }) {
      const fullArrays = Object.fromEntries(Object.entries(seedArrays).map(([name, { encoded }]) => [name,
        Object.hasOwn(changedArrays, name)
          ? changedArrays[name].map(row => typeof row === "number" ? JSON.parse(encoded[row]) : row)
          : encoded.map(row => JSON.parse(row)),
      ]));
      return { arrays: fullArrays, objects: expandEntries(changedObjects, seedObjects), maps: expandEntries(changedMaps, seedMaps) };
    },
  };
}
