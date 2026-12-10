import { useState } from 'react';
import { ReactFlow, Background, Controls, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Empty } from './ui.jsx';
const labels = {
  changed: 'Changed',
  direct: 'Direct impact',
  indirect: 'Indirect impact',
  unaffected: 'Unchanged',
};
export default function Graph({ components = [], impact = [] }) {
  const [selected, setSelected] = useState(null);
  if (!components.length)
    return (
      <Empty title="No components to plot">
        <p>Register components and define their dependencies.</p>
      </Empty>
    );
  const info = new Map(impact.map((n) => [n.id, n]));
  const byId = new Map(components.map((c) => [c.id ?? c._id, c]));
  const columns = new Map();
  const nodes = components.map((c, i) => {
    const id = c.id ?? c._id,
      n = info.get(id);
    const col = n?.distance ?? (impact.length ? 3 : i % 3),
      row = columns.get(col) ?? 0;
    columns.set(col, row + 1);
    return {
      id,
      position: { x: col * 235, y: row * 95 },
      sourcePosition: 'right',
      targetPosition: 'left',
      className: 'graph-node ' + (n?.kind ?? 'unaffected'),
      data: { label: c.name },
    };
  });
  const edges = components.flatMap((c) =>
    c.dependencies
      .filter((id) => byId.has(id))
      .map((id) => ({
        id: (c.id ?? c._id) + '-' + id,
        source: c.id ?? c._id,
        target: id,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#609caa' },
        style: { stroke: '#609caa', strokeWidth: 2 },
      })),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Dependency graph</h2>
        <small>Consumer → provider</small>
      </div>
      <div className="graph">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          colorMode="dark"
          fitView
          minZoom={0.15}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, n) => setSelected(n.id)}
        >
          <Background color="#385051" gap={18} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="legend">
        {Object.entries(labels).map(([k, v]) => (
          <span key={k}>
            <i className={k} />
            {v}
          </span>
        ))}
      </div>
      {selected && byId.has(selected) && (
        <p className="inset">
          {byId.get(selected).name} ·{' '}
          {byId.get(selected).directories.join(', ')}
        </p>
      )}
      <details>
        <summary>Dependency paths and component details</summary>
        {components.map((c) => {
          const n = info.get(c.id ?? c._id);
          return (
            <p key={c.id ?? c._id}>
              <strong>{c.name}</strong> · {labels[n?.kind ?? 'unaffected']} ·
              Depends on{' '}
              {c.dependencies
                .map((d) => byId.get(d)?.name)
                .filter(Boolean)
                .join(', ') || 'none'}
              {n?.distance > 0 &&
                ' · Impact path: ' +
                  n.path.map((id) => byId.get(id)?.name).join(' → ')}
            </p>
          );
        })}
      </details>
    </section>
  );
}
