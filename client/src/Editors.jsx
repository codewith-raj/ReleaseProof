import { ActionForm, Field, Modal } from './ui.jsx';
import { useWrite } from './api.js';
const split = (text) =>
  text
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
const select = (options, initial, name) => (
  <select name={name} defaultValue={initial}>
    {options.map((v) => (
      <option key={v} value={v}>
        {v.replaceAll('_', ' ')}
      </option>
    ))}
  </select>
);
const changeTypes = [
  'feature',
  'bug_fix',
  'refactor',
  'api_change',
  'database_migration',
  'authentication_change',
  'configuration_change',
  'dependency_update',
  'documentation',
];
export function Editor({
  kind,
  base = '',
  item = {},
  components = [],
  close,
  done,
}) {
  const write = useWrite(),
    edit = Boolean(item._id),
    type =
      kind === 'project'
        ? 'project'
        : kind === 'component'
          ? 'component'
          : 'candidate';
  return (
    <Modal title={(edit ? 'Edit ' : 'New ') + type} close={close}>
      <ActionForm
        submit={edit ? 'Save changes' : 'Create ' + type}
        onSubmit={async (f) => {
          const data = Object.fromEntries(f);
          let path;
          if (kind === 'project') path = edit ? base : '/projects';
          if (kind === 'component') {
            path = base + '/components' + (edit ? '/' + item._id : '');
            data.dependencies = f.getAll('dependencies');
            data.directories = split(data.directories);
            data.review = f.has('review');
          }
          if (kind === 'release') {
            path = base + '/releases' + (edit ? '/' + item._id : '');
            if (edit) data.serial = item.serial;
          }
          const result = await write.mutateAsync({
            path,
            method: edit ? 'PATCH' : 'POST',
            body: data,
          });
          close();
          done?.(result);
        }}
      >
        <Field label={kind === 'release' ? 'Candidate title' : 'Name'}>
          <input
            name={kind === 'release' ? 'title' : 'name'}
            defaultValue={item.title ?? item.name}
            maxLength="100"
            required
            autoFocus
          />
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            defaultValue={item.description}
            maxLength="1600"
            rows="2"
          />
        </Field>
        {kind === 'project' && (
          <>
            <Field label="Repository URL (optional)">
              <input
                type="url"
                name="repositoryUrl"
                defaultValue={item.repositoryUrl}
              />
            </Field>
            <Field label="Default branch">
              <input
                name="defaultBranch"
                defaultValue={item.defaultBranch ?? 'main'}
                required
              />
            </Field>
          </>
        )}
        {kind === 'component' && (
          <>
            <div className="pair">
              <Field label="Category">
                {select(
                  [
                    'frontend',
                    'api',
                    'database',
                    'library',
                    'tests',
                    'infrastructure',
                    'other',
                  ],
                  item.category ?? 'other',
                  'category',
                )}
              </Field>
              <Field label="Criticality">
                {select(
                  ['low', 'medium', 'high', 'critical'],
                  item.criticality ?? 'medium',
                  'criticality',
                )}
              </Field>
            </div>
            <Field label="Repository directories (one per line)">
              <textarea
                name="directories"
                placeholder="server/src"
                defaultValue={item.directories?.join('\n')}
                required
              />
            </Field>
            <fieldset>
              <legend>Depends on</legend>
              {components
                .filter((c) => c._id !== item._id)
                .map((c) => (
                  <label className="check" key={c._id}>
                    <input
                      type="checkbox"
                      name="dependencies"
                      value={c._id}
                      defaultChecked={item.dependencies?.includes(c._id)}
                    />
                    {c.name}
                  </label>
                ))}
              {!components.some((c) => c._id !== item._id) && (
                <small>No other components registered.</small>
              )}
            </fieldset>
            <label className="check">
              <input
                type="checkbox"
                name="review"
                defaultChecked={item.review}
              />
              Always require manual review
            </label>
          </>
        )}
        {kind === 'release' && (
          <>
            <div className="pair">
              <Field label="Release version">
                <input
                  name="version"
                  placeholder="1.0.0"
                  defaultValue={item.version}
                  required
                />
              </Field>
              <Field label="Change type">
                {select(
                  changeTypes,
                  item.changeType ?? 'feature',
                  'changeType',
                )}
              </Field>
            </div>
            {['baseCommit', 'targetCommit'].map((key, i) => (
              <Field key={key} label={i ? 'Target commit' : 'Base commit'}>
                <input
                  name={key}
                  className="mono"
                  pattern="([a-fA-F0-9]{7,40}|[a-fA-F0-9]{64})"
                  title="7–40 or 64 hexadecimal digits"
                  defaultValue={item[key]}
                  required
                />
              </Field>
            ))}
          </>
        )}
      </ActionForm>
    </Modal>
  );
}
