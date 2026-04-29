"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/shared/button";
import { DataStateCard } from "@/components/shared/data-state-card";
import { useAuth } from "@/hooks/useAuth";
import type { AuthRole } from "@/lib/auth";
import { listActiveSessions, revokeOtherSessions } from "@/lib/auth-api";
import {
  getOrganizationDetails,
  inviteOrganizationMember,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  transferOrganizationOwner,
  updateOrganizationMember,
  updateOrganizationSettings,
  type OrganizationDetails,
} from "@/lib/organization-management";

const roles: AuthRole[] = ["ADMIN", "RECRUITER", "HIRING_MANAGER"];

function formatRole(role: AuthRole) {
  return role
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function DashboardSettingsPage() {
  const { accessToken, user } = useAuth();
  const [organization, setOrganization] = useState<OrganizationDetails | null>(null);
  const [sessions, setSessions] = useState<Array<{ id: string; createdAt: string; expiresAt: string }>>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<AuthRole>("RECRUITER");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const loadOrganization = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const details = await getOrganizationDetails(accessToken);

      setOrganization(details);
      setName(details.name);
      setSlug(details.slug);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Organization settings could not be loaded");
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadOrganization();
  }, [loadOrganization]);

  useEffect(() => {
    async function loadSessions() {
      if (!accessToken) {
        return;
      }

      try {
        const result = await listActiveSessions();
        setSessions(result.sessions);
      } catch {
        setSessions([]);
      }
    }

    void loadSessions();
  }, [accessToken]);

  async function submitSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setPendingAction("settings");
    setError(null);
    setNotice(null);

    try {
      const details = await updateOrganizationSettings(accessToken, { name, slug });

      setOrganization(details);
      setNotice("Organization settings updated.");
    } catch (settingsError) {
      setError(settingsError instanceof Error ? settingsError.message : "Settings could not be saved");
    } finally {
      setPendingAction(null);
    }
  }

  async function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setPendingAction("invite");
    setError(null);
    setNotice(null);

    try {
      const result = await inviteOrganizationMember(accessToken, {
        email: inviteEmail,
        name: inviteName || undefined,
        role: inviteRole,
      });

      setInviteEmail("");
      setInviteName("");
      setInviteRole("RECRUITER");
      setNotice(`Invitation sent. Accept URL: ${result.acceptUrl}`);
      await loadOrganization();
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : "Invitation could not be sent");
    } finally {
      setPendingAction(null);
    }
  }

  async function changeRole(memberId: string, role: AuthRole) {
    if (!accessToken) {
      return;
    }

    setPendingAction(memberId);
    setError(null);

    try {
      await updateOrganizationMember(accessToken, memberId, { role });
      await loadOrganization();
    } catch (roleError) {
      setError(roleError instanceof Error ? roleError.message : "Role could not be updated");
    } finally {
      setPendingAction(null);
    }
  }

  async function removeMember(memberId: string) {
    if (!accessToken) {
      return;
    }

    setPendingAction(memberId);
    setError(null);

    try {
      await removeOrganizationMember(accessToken, memberId);
      await loadOrganization();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Member could not be removed");
    } finally {
      setPendingAction(null);
    }
  }

  async function transferOwner(memberId: string) {
    if (!accessToken) {
      return;
    }

    setPendingAction(`owner-${memberId}`);
    setError(null);

    try {
      await transferOrganizationOwner(accessToken, memberId);
      await loadOrganization();
    } catch (transferError) {
      setError(transferError instanceof Error ? transferError.message : "Ownership could not be transferred");
    } finally {
      setPendingAction(null);
    }
  }

  async function revokeInvitation(invitationId: string) {
    if (!accessToken) {
      return;
    }

    setPendingAction(invitationId);
    setError(null);

    try {
      await revokeOrganizationInvitation(accessToken, invitationId);
      await loadOrganization();
    } catch (revokeError) {
      setError(revokeError instanceof Error ? revokeError.message : "Invitation could not be revoked");
    } finally {
      setPendingAction(null);
    }
  }

  async function revokeOtherBrowserSessions() {
    setPendingAction("sessions");
    setError(null);
    setNotice(null);

    try {
      await revokeOtherSessions();
      const result = await listActiveSessions();
      setSessions(result.sessions);
      setNotice("Other active sessions were revoked.");
    } catch (sessionError) {
      setError(sessionError instanceof Error ? sessionError.message : "Sessions could not be revoked");
    } finally {
      setPendingAction(null);
    }
  }

  if (isLoading && !organization) {
    return (
      <section className="section-card settings-card">
        <span className="section-badge">Organization</span>
        <h2>Loading settings</h2>
        <p>Preparing team management and organization controls.</p>
      </section>
    );
  }

  if (!organization) {
    return (
      <DataStateCard
        actionLabel="Retry settings"
        description={error ?? "Organization settings are unavailable."}
        onAction={() => {
          void loadOrganization();
        }}
        title="Settings unavailable"
      />
    );
  }

  const isOwner = organization.ownerId === user?.id || !organization.ownerId;

  return (
    <div className="settings-page">
      {error ? (
        <DataStateCard
          actionLabel="Dismiss"
          description={error}
          onAction={() => setError(null)}
          title="Action failed"
        />
      ) : null}
      {notice ? (
        <section className="section-card settings-notice">
          <strong>{notice}</strong>
        </section>
      ) : null}

      <section className="section-card settings-card">
        <div className="section-heading">
          <div>
            <span className="section-badge">Security</span>
            <h2>Active sessions</h2>
            <p>Review current browser sessions and revoke older sessions when needed.</p>
          </div>
        </div>
        <div className="settings-member-list">
          {sessions.length === 0 ? <div className="settings-empty">No active sessions loaded.</div> : null}
          {sessions.map((session, index) => (
            <article className="settings-member-card" key={session.id}>
              <div>
                <strong>{index === 0 ? "Most recent session" : "Active session"}</strong>
                <span>
                  Created {formatDate(session.createdAt)} · expires {formatDate(session.expiresAt)}
                </span>
              </div>
            </article>
          ))}
        </div>
        <Button
          isLoading={pendingAction === "sessions"}
          onClick={() => {
            void revokeOtherBrowserSessions();
          }}
          variant="secondary"
        >
          Revoke other sessions
        </Button>
      </section>

      <section className="section-card settings-card">
        <div className="section-heading">
          <div>
            <span className="section-badge">Organization settings</span>
            <h2>{organization.name}</h2>
            <p>Update the workspace name and public slug used by team-level settings.</p>
          </div>
        </div>
        <form className="settings-form" onSubmit={submitSettings}>
          <label className="auth-field">
            <span>Name</span>
            <input className="auth-input" onChange={(event) => setName(event.target.value)} value={name} />
          </label>
          <label className="auth-field">
            <span>Slug</span>
            <input className="auth-input" onChange={(event) => setSlug(event.target.value)} value={slug} />
          </label>
          <Button isLoading={pendingAction === "settings"} type="submit">
            Save settings
          </Button>
        </form>
      </section>

      <section className="section-card settings-card">
        <div className="section-heading">
          <div>
            <span className="section-badge">Invite team members</span>
            <h2>Add a teammate</h2>
            <p>Invitations create pending seats and are completed when the recipient accepts the link.</p>
          </div>
        </div>
        <form className="settings-form settings-invite-form" onSubmit={submitInvite}>
          <label className="auth-field">
            <span>Email</span>
            <input
              className="auth-input"
              onChange={(event) => setInviteEmail(event.target.value)}
              required
              type="email"
              value={inviteEmail}
            />
          </label>
          <label className="auth-field">
            <span>Name</span>
            <input
              className="auth-input"
              onChange={(event) => setInviteName(event.target.value)}
              type="text"
              value={inviteName}
            />
          </label>
          <label className="auth-field">
            <span>Role</span>
            <select
              className="auth-input"
              onChange={(event) => setInviteRole(event.target.value as AuthRole)}
              value={inviteRole}
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {formatRole(role)}
                </option>
              ))}
            </select>
          </label>
          <Button isLoading={pendingAction === "invite"} type="submit">
            Send invite
          </Button>
        </form>
      </section>

      <section className="section-card settings-card">
        <div className="section-heading">
          <div>
            <span className="section-badge">Members</span>
            <h2>Roles and ownership</h2>
            <p>Admins can manage roles and remove users. Ownership transfer is limited to the current owner.</p>
          </div>
        </div>
        <div className="settings-member-list">
          {organization.members.map((member) => {
            const memberIsOwner = organization.ownerId === member.id;

            return (
              <article className="settings-member-card" key={member.id}>
                <div>
                  <strong>
                    {member.name ?? member.email}
                    {memberIsOwner ? " owner" : ""}
                  </strong>
                  <span>{member.email}</span>
                </div>
                <select
                  className="auth-input"
                  disabled={pendingAction === member.id || member.id === user?.id || memberIsOwner}
                  onChange={(event) => {
                    void changeRole(member.id, event.target.value as AuthRole);
                  }}
                  value={member.role}
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {formatRole(role)}
                    </option>
                  ))}
                </select>
                <div className="settings-member-actions">
                  <Button
                    disabled={!isOwner || memberIsOwner}
                    isLoading={pendingAction === `owner-${member.id}`}
                    onClick={() => {
                      void transferOwner(member.id);
                    }}
                    size="sm"
                    variant="secondary"
                  >
                    Transfer owner
                  </Button>
                  <Button
                    disabled={member.id === user?.id || memberIsOwner}
                    isLoading={pendingAction === member.id}
                    onClick={() => {
                      void removeMember(member.id);
                    }}
                    size="sm"
                    variant="danger"
                  >
                    Remove
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section-card settings-card">
        <div className="section-heading">
          <div>
            <span className="section-badge">Pending invitations</span>
            <h2>Invitation queue</h2>
          </div>
        </div>
        <div className="settings-member-list">
          {organization.invitations.length === 0 ? (
            <div className="settings-empty">No invitations yet.</div>
          ) : null}
          {organization.invitations.map((invitation) => (
            <article className="settings-member-card" key={invitation.id}>
              <div>
                <strong>{invitation.email}</strong>
                <span>
                  {formatRole(invitation.role)} · {invitation.status.toLowerCase()} · expires{" "}
                  {formatDate(invitation.expiresAt)}
                </span>
              </div>
              <Button
                disabled={invitation.status !== "PENDING"}
                isLoading={pendingAction === invitation.id}
                onClick={() => {
                  void revokeInvitation(invitation.id);
                }}
                size="sm"
                variant="secondary"
              >
                Revoke
              </Button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
