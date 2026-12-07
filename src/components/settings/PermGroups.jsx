import { PERM_GROUPS } from "../../lib/auth.js";

export default function PermGroups({ perms, onChange, disabled }) {
  return (
    <div className="perm-groups">
      {PERM_GROUPS.map((group) => (
        <div className="perm-group" key={group.page}>
          <span className="perm-group-title">{group.page}</span>
          {group.perms.map((perm) => (
            <label className="perm-item" key={perm.key}>
              <input
                type="checkbox"
                checked={!!perms[perm.key]}
                disabled={disabled}
                onChange={(e) =>
                  onChange({ ...perms, [perm.key]: e.target.checked })
                }
              />
              <span>{perm.label}</span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
