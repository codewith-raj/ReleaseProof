// Edge A → B means A depends on B. Start at changed providers and visit consumers.
export function impact(components, changedIds) {
  const reverse = new Map(components.map((c) => [c.id, []]));
  for (const c of components)
    for (const dep of c.dependencies) reverse.get(dep)?.push(c.id);
  const queue = [...new Set(changedIds)].filter((id) => reverse.has(id));
  const depth = new Map(queue.map((id) => [id, 0])),
    parent = new Map();
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const consumer of reverse.get(id)) {
      if (depth.has(consumer)) continue;
      depth.set(consumer, depth.get(id) + 1);
      parent.set(consumer, id);
      queue.push(consumer);
    }
  }
  return components.map(({ id, name }) => {
    const distance = depth.get(id) ?? null;
    const path = [];
    if (distance !== null)
      for (let node = id; node !== undefined; node = parent.get(node))
        path.push(node);
    return {
      id,
      name,
      distance,
      path: path.reverse(),
      kind:
        distance === null
          ? 'unaffected'
          : distance === 0
            ? 'changed'
            : distance === 1
              ? 'direct'
              : 'indirect',
    };
  });
}
