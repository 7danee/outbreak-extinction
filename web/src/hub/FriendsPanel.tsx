import { useMemo, useState } from 'react';
import type { FriendInfo } from '@shared/types';
import { Icon } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

export function FriendsPanel({
  friends,
  onAdd,
  onRemove,
}: {
  friends: FriendInfo[];
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
}) {
  const [name, setName] = useState('');

  const sorted = useMemo(
    () => [...friends].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)),
    [friends],
  );
  const onlineCount = friends.filter((f) => f.online).length;

  const submit = () => {
    if (name.trim()) {
      onAdd(name.trim());
      setName('');
    }
  };

  return (
    <div className="panel">
      <PanelHeader
        icon="crew"
        title="Friends"
        subtitle={`${onlineCount} online · ${friends.length} total`}
        right={
          <div className="friend-add">
            <input
              className="field__input"
              placeholder="Add by name (online)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
            <button className="btn-primary" onClick={submit}>
              <Icon name="userAdd" />
            </button>
          </div>
        }
      />

      <div className="friends framed">
        {sorted.map((f) => (
          <div key={f.id} className="friend">
            <span className={`statusdot ${f.online ? 'statusdot--online' : ''}`} />
            <span className="friend__name">{f.name}</span>
            <span className={`friend__status ${f.online ? 'is-online' : ''}`}>
              {f.online ? 'Online' : 'Offline'}
            </span>
            <span className="friend__level tnum">LVL {f.level}</span>
            <button className="icon-btn friend__remove" onClick={() => onRemove(f.id)}>
              <Icon name="userRemove" />
            </button>
          </div>
        ))}
        {friends.length === 0 && (
          <div className="empty-note">No friends yet — add an online operator by name.</div>
        )}
      </div>
    </div>
  );
}
