import { useState } from 'react';
import type { CrewInfo, CrewSummary } from '@shared/types';
import { Icon } from '../components/Icon';
import { PanelHeader } from './PanelHeader';

export function CrewsPanel({
  crew,
  crews,
  onCreate,
  onJoin,
  onLeave,
  onRename,
  onKick,
}: {
  crew: CrewInfo | null;
  crews: CrewSummary[];
  onCreate: (tag: string, name: string) => void;
  onJoin: (tag: string) => void;
  onLeave: () => void;
  onRename: (name: string) => void;
  onKick: (memberName: string) => void;
}) {
  const [tag, setTag] = useState('');
  const [name, setName] = useState('');
  const [newName, setNewName] = useState('');

  return (
    <div className="panel">
      <PanelHeader icon="crews" title="Crews" subtitle="Team up under a shared tag" />

      {crew ? (
        <div className="crew">
          <div className="crew__hero framed">
            <div className="crew__badge">[{crew.tag}]</div>
            <div className="crew__id">
              <h3 className="crew__name">{crew.name}</h3>
              <span className="crew__sub">
                {crew.memberCount} member{crew.memberCount === 1 ? '' : 's'}
                {crew.isOwner ? ' · Owner' : ''}
              </span>
            </div>
            <button className="btn-ghost btn-ghost--danger" onClick={onLeave}>
              <Icon name="leave" />
              LEAVE
            </button>
          </div>

          {crew.isOwner && (
            <div className="crew__edit framed">
              <div className="crew__members-head">MANAGE CREW</div>
              <div className="crew__create-row">
                <input
                  className="field__input"
                  placeholder="New crew name"
                  maxLength={24}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
                <button
                  className="btn-primary"
                  disabled={newName.trim().length < 2}
                  onClick={() => {
                    onRename(newName);
                    setNewName('');
                  }}
                >
                  <Icon name="save" />
                  RENAME
                </button>
              </div>
            </div>
          )}

          <div className="crew__members framed">
            <div className="crew__members-head">MEMBERS</div>
            <div className="crew__members-scroll">
              {crew.members.map((m, i) => (
                <div key={i} className="crew__member">
                  <span className={`statusdot ${m.online ? 'statusdot--online' : ''}`} />
                  <span className="crew__member-name">{m.name}</span>
                  <span className="crew__member-level tnum">LVL {m.level}</span>
                  {crew.isOwner && (
                    <button
                      className="crew__kick"
                      title={`Kick ${m.name}`}
                      onClick={() => onKick(m.name)}
                    >
                      <Icon name="userRemove" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="crew">
          <div className="crew__create framed">
            <div className="crew__create-title">CREATE A CREW</div>
            <div className="crew__create-row">
              <input
                className="field__input crew__tag"
                placeholder="TAG"
                maxLength={8}
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase())}
              />
              <input
                className="field__input"
                placeholder="Crew name"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button
                className="btn-primary"
                disabled={tag.trim().length < 2 || name.trim().length < 2}
                onClick={() => onCreate(tag, name)}
              >
                <Icon name="plus" />
                CREATE
              </button>
            </div>
          </div>

          <div className="crew__list framed">
            <div className="crew__members-head">JOIN A CREW</div>
            <div className="crew__members-scroll">
              {crews.map((c) => (
                <div key={c.tag} className="crew__row">
                  <span className="crew__row-tag">[{c.tag}]</span>
                  <span className="crew__row-name">{c.name}</span>
                  <span className="crew__row-count tnum">{c.memberCount}</span>
                  <button className="btn-ghost" onClick={() => onJoin(c.tag)}>
                    JOIN
                  </button>
                </div>
              ))}
              {crews.length === 0 && <div className="empty-note">No crews yet — start one.</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
