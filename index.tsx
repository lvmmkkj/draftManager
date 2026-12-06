/*
 * DraftManager, a Vencord plugin
 * Copyright (c) 2026 lucas.vmm
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { classNameFactory } from "@utils/css";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import {
    ChannelStore,
    DraftStore,
    DraftType,
    FluxDispatcher,
    GuildStore,
    Modal,
    NavigationRouter,
    openModal,
    UserStore,
    useStateFromStores
} from "@webpack/common";

export const AUTHOR = { name: "lucas.vmm", id: 418195992605884427n };

const cl = classNameFactory("vc-dm-");

interface Entry {
    channelId: string;
    text: string;
    timestamp: number;
}

function getDrafts(): Entry[] {
    const mine = DraftStore.getState()[UserStore.getCurrentUser().id] ?? {};
    return Object.entries(mine)
        .map(([channelId, drafts]) => {
            const d = drafts?.[DraftType.ChannelMessage] as { draft?: string; timestamp?: number; } | undefined;
            return { channelId, text: d?.draft ?? "", timestamp: d?.timestamp ?? 0 };
        })
        .filter(e => e.text.trim())
        .sort((a, b) => b.timestamp - a.timestamp);
}

function where(channelId: string) {
    const channel = ChannelStore.getChannel(channelId);
    if (!channel) return { label: "Unknown channel", guildId: null };
    if (!channel.guild_id) {
        const user = UserStore.getUser(channel.recipients?.[0] ?? "");
        return { label: channel.name || (user ? `@${user.username}` : "Direct message"), guildId: null };
    }
    return { label: `#${channel.name} · ${GuildStore.getGuild(channel.guild_id)?.name ?? "server"}`, guildId: channel.guild_id };
}

function ago(ts: number) {
    if (!ts) return "";
    const m = Math.floor((Date.now() - ts) / 60_000);
    if (m < 60) return `${m || 1} min ago`;
    const h = Math.floor(m / 60);
    return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
}

const clear = (channelId: string) => FluxDispatcher.dispatch({ type: "DRAFT_CLEAR", channelId, draftType: DraftType.ChannelMessage });

function DraftModal({ modalProps }: { modalProps: RenderModalProps; }) {
    const drafts = useStateFromStores([DraftStore], getDrafts);

    return (
        <Modal {...modalProps} size="md" title="Unsent drafts" subtitle={`${drafts.length} message${drafts.length === 1 ? "" : "s"} you started typing and never sent.`}
            actions={[
                ...(drafts.length > 1 ? [{ text: "Delete all", variant: "critical-primary", onClick: () => drafts.forEach(d => clear(d.channelId)) }] : []),
                { text: "Close", variant: "primary", onClick: modalProps.onClose }
            ]}>
            <div className={cl("list")}>
                {drafts.length === 0 && <p className={cl("empty")}>No drafts. Everything you typed was sent! ✨</p>}
                {drafts.map(d => {
                    const { label, guildId } = where(d.channelId);
                    return (
                        <div key={d.channelId} className={cl("card")}>
                            <div className={cl("head")}>
                                <span className={cl("where")}>{label}</span>
                                <span className={cl("time")}>{ago(d.timestamp)}</span>
                            </div>
                            <p className={cl("text")}>{d.text.length > 300 ? d.text.slice(0, 300) + "…" : d.text}</p>
                            <div className={cl("buttons")}>
                                <button className={cl("btn")} onClick={() => {
                                    modalProps.onClose();
                                    NavigationRouter.transitionTo(`/channels/${guildId ?? "@me"}/${d.channelId}`);
                                }}>Open</button>
                                <button className={cl("btn", "danger")} onClick={() => clear(d.channelId)}>Delete</button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
}

export const openDrafts = () => openModal(props => <DraftModal modalProps={props} />);

export default definePlugin({
    name: "DraftManager",
    description: "See every message you started typing and never sent, in all channels, and open or delete them. Use /drafts.",
    tags: ["Chat", "Utility"],
    authors: [AUTHOR],
    searchTerms: ["draft", "unsent", "messages"],

    toolboxActions: { "Unsent drafts": openDrafts },
    commands: [{
        name: "drafts",
        description: "List the messages you started typing and never sent",
        execute: () => { openDrafts(); }
    }]
});
