import type { AppDispatch } from '../../app/store'
import {
    addConversation,
    removeConversation,
    setConversationOwner,
    setConversations,
    setConversationsError,
    setConversationsLoading,
    type Conversation,
    type ConversationType
} from './conversationSlice'
import {
    getStableConversationId,
    getUserList,
    joinRoom
} from '../../services/chatService'

export type ConversationMeta = {
    lastMessage: string
    lastMessageTime: string
    unreadCount: number
    members?: string[]
    owner?: string
}

export type SharedGroupRecord = {
    name: string
    members: string[]
    createdBy: string
    createdAt: string
}

const SHARED_GROUPS_KEY = 'chat_shared_groups_v1'
const PENDING_JOINS_KEY = 'chat_pending_group_joins_v1'
const GROUP_SYNC_CHANNEL = 'chat_group_sync_v1'

export function getConversationKey(
    type: ConversationType,
    name: string
): string {
    return `${type}:${name.trim().toLowerCase()}`
}

function getMetaStorageKey(username: string): string {
    return `chat_conv_meta_${username.trim().toLowerCase()}`
}

function getLocalConvsStorageKey(username: string): string {
    return `chat_conv_local_${username.trim().toLowerCase()}`
}

function deduplicateNames(names: string[]): string[] {
    const seen = new Set<string>()
    const result: string[] = []

    for (const raw of names) {
        const trimmed = raw.trim()
        if (!trimmed) continue
        const lower = trimmed.toLowerCase()
        if (seen.has(lower)) continue
        seen.add(lower)
        result.push(trimmed)
    }

    return result
}

export function getOtherGroupMembers(
    allMembers: string[],
    currentUsername: string
): string[] {
    const normalizedSelf = currentUsername.trim().toLowerCase()
    return deduplicateNames(allMembers).filter(
        (member) => member.toLowerCase() !== normalizedSelf
    )
}

function loadSharedGroups(): Record<string, SharedGroupRecord> {
    try {
        const raw = localStorage.getItem(SHARED_GROUPS_KEY)
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object'
            ? (parsed as Record<string, SharedGroupRecord>)
            : {}
    } catch {
        return {}
    }
}

function saveSharedGroups(groups: Record<string, SharedGroupRecord>): void {
    try {
        localStorage.setItem(SHARED_GROUPS_KEY, JSON.stringify(groups))
    } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
    }
}

function loadAllPendingJoins(): Record<string, SharedGroupRecord[]> {
    try {
        const raw = localStorage.getItem(PENDING_JOINS_KEY)
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object'
            ? (parsed as Record<string, SharedGroupRecord[]>)
            : {}
    } catch {
        return {}
    }
}

function saveAllPendingJoins(
    pending: Record<string, SharedGroupRecord[]>
): void {
    try {
        localStorage.setItem(PENDING_JOINS_KEY, JSON.stringify(pending))
    } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
    }
}

function notifyGroupSync(
    groupName: string,
    type: 'GROUP_SYNC' | 'GROUP_LEFT' = 'GROUP_SYNC',
    actor?: string
): void {
    if (typeof BroadcastChannel === 'undefined') return
    try {
        const channel = new BroadcastChannel(GROUP_SYNC_CHANNEL)
        channel.postMessage({ type, groupName, actor })
        channel.close()
    } catch {
        // Bỏ qua nếu trình duyệt không hỗ trợ BroadcastChannel
    }
}

function getPendingMembersForGroup(groupKey: string): string[] {
    const allPending = loadAllPendingJoins()
    const pendingMembers: string[] = []

    for (const [memberKey, queue] of Object.entries(allPending)) {
        if (!Array.isArray(queue)) continue
        const found = queue.some(
            (item) => getConversationKey(1, item.name) === groupKey
        )
        if (found) {
            pendingMembers.push(memberKey)
        }
    }

    return pendingMembers
}

function buildGroupConversationForUser(
    record: SharedGroupRecord,
    username: string
): Conversation {
    const allMembers = deduplicateNames(record.members)
    const otherMembers = getOtherGroupMembers(allMembers, username)
    const totalMembers = Math.max(allMembers.length, 1)

    return {
        id: getStableConversationId(1, record.name),
        name: record.name,
        type: 1,
        lastMessage:
            totalMembers > 1
                ? `Nhóm gồm ${totalMembers} thành viên`
                : 'Nhóm mới được tạo',
        lastMessageTime: record.createdAt,
        unreadCount: 0,
        members: otherMembers,
        owner: record.createdBy || undefined
    }
}

// Lưu thông tin nhóm dùng chung và xếp hàng tự động JOIN_ROOM cho từng thành viên được thêm
export function registerSharedGroup(
    groupName: string,
    addedMembers: string[],
    creatorUsername: string,
    createdAt: string
): Conversation {
    const trimmedGroup = groupName.trim()
    const key = getConversationKey(1, trimmedGroup)
    const sharedGroups = loadSharedGroups()
    const existingShared = sharedGroups[key]

    const allMembers = deduplicateNames([
        ...(existingShared?.members ?? []),
        creatorUsername,
        ...addedMembers
    ])

    const record: SharedGroupRecord = {
        name: trimmedGroup,
        members: allMembers,
        createdBy: existingShared?.createdBy || creatorUsername.trim(),
        createdAt: existingShared?.createdAt || createdAt
    }

    sharedGroups[key] = record
    saveSharedGroups(sharedGroups)

    const allPending = loadAllPendingJoins()
    const normalizedCreator = creatorUsername.trim().toLowerCase()

    for (const member of allMembers) {
        const memberKey = member.toLowerCase()
        if (memberKey === normalizedCreator) continue

        const currentQueue = Array.isArray(allPending[memberKey])
            ? allPending[memberKey]
            : []
        const filteredQueue = currentQueue.filter(
            (item) => getConversationKey(1, item.name) !== key
        )
        filteredQueue.push(record)
        allPending[memberKey] = filteredQueue
    }

    saveAllPendingJoins(allPending)
    notifyGroupSync(trimmedGroup)

    return buildGroupConversationForUser(record, creatorUsername)
}

// Hợp nhất danh sách thành viên và chủ phòng của nhóm (ưu tiên dữ liệu server khi authoritative = true)
export function mergeSharedGroupMembers(
    groupName: string,
    incomingMembers: string[],
    currentUsername: string,
    options?: {
        owner?: string
        authoritative?: boolean
    }
): { otherMembers: string[]; owner?: string } {
    const trimmedGroup = groupName.trim()
    const key = getConversationKey(1, trimmedGroup)
    const sharedGroups = loadSharedGroups()
    const existing = sharedGroups[key]

    const resolvedOwner = options?.owner?.trim() || existing?.createdBy || undefined

    // Khi dữ liệu lấy trực tiếp từ backend, giữ thêm các thành viên đang chờ tự động JOIN_ROOM
    const mergedAll = options?.authoritative
        ? (() => {
              const pendingKeys = getPendingMembersForGroup(key)
              const existingPendingNames = (existing?.members ?? []).filter(
                  (name) => pendingKeys.includes(name.trim().toLowerCase())
              )
              return deduplicateNames([
                  ...(resolvedOwner ? [resolvedOwner] : []),
                  ...incomingMembers,
                  ...existingPendingNames
              ])
          })()
        : deduplicateNames([
              ...(resolvedOwner ? [resolvedOwner] : []),
              ...(existing?.members ?? []),
              ...incomingMembers
          ])

    if (mergedAll.length > 0 || resolvedOwner) {
        sharedGroups[key] = {
            name: existing?.name || trimmedGroup,
            members: mergedAll,
            createdBy: resolvedOwner || '',
            createdAt: existing?.createdAt || ''
        }
        saveSharedGroups(sharedGroups)
    }

    return {
        otherMembers: getOtherGroupMembers(mergedAll, currentUsername),
        owner: resolvedOwner
    }
}

// Xóa thành viên vừa rời nhóm khỏi bộ nhớ dùng chung và thông báo cho các tab khác
export function leaveSharedGroup(groupName: string, username: string): void {
    const trimmedGroup = groupName.trim()
    const normalizedUser = username.trim().toLowerCase()
    if (!trimmedGroup || !normalizedUser) return

    const key = getConversationKey(1, trimmedGroup)
    const sharedGroups = loadSharedGroups()
    const existing = sharedGroups[key]

    if (existing) {
        sharedGroups[key] = {
            ...existing,
            members: existing.members.filter(
                (member) => member.trim().toLowerCase() !== normalizedUser
            )
        }
        saveSharedGroups(sharedGroups)
    }

    const allPending = loadAllPendingJoins()
    if (Array.isArray(allPending[normalizedUser])) {
        const filtered = allPending[normalizedUser].filter(
            (item) => getConversationKey(1, item.name) !== key
        )
        if (filtered.length === 0) {
            delete allPending[normalizedUser]
        } else {
            allPending[normalizedUser] = filtered
        }
        saveAllPendingJoins(allPending)
    }

    removeLocalOnlyConversation(username, 1, trimmedGroup)
    removeConversationMeta(username, 1, trimmedGroup)
    notifyGroupSync(trimmedGroup, 'GROUP_LEFT', username.trim())
}

function isAlreadyInRoomOrMissingError(message: string): {
    joined: boolean
    drop: boolean
} {
    const lower = message.toLowerCase()
    if (lower.includes('exist') && lower.includes('user')) {
        return { joined: true, drop: true }
    }
    if (lower.includes('already')) {
        return { joined: true, drop: true }
    }
    if (lower.includes('not exist') || lower.includes('không tồn tại')) {
        return { joined: false, drop: true }
    }
    return { joined: false, drop: false }
}

// Tự động JOIN_ROOM cho các nhóm mà tài khoản này mới được người khác thêm vào
export async function syncPendingGroupsForUser(
    username: string
): Promise<Conversation[]> {
    const userKey = username.trim().toLowerCase()
    if (!userKey) return []

    const allPending = loadAllPendingJoins()
    const queue = Array.isArray(allPending[userKey]) ? allPending[userKey] : []
    if (queue.length === 0) return []

    const sharedGroups = loadSharedGroups()
    const remaining: SharedGroupRecord[] = []
    const syncedConversations: Conversation[] = []

    for (const item of queue) {
        const groupKey = getConversationKey(1, item.name)
        const latestRecord = sharedGroups[groupKey] ?? item

        try {
            await joinRoom(latestRecord.name)
            const conv = buildGroupConversationForUser(latestRecord, username)
            upsertLocalOnlyConversation(username, conv)
            syncedConversations.push(conv)
        } catch (err) {
            const msg = err instanceof Error ? err.message : ''
            const status = isAlreadyInRoomOrMissingError(msg)

            if (status.joined) {
                const conv = buildGroupConversationForUser(
                    latestRecord,
                    username
                )
                upsertLocalOnlyConversation(username, conv)
                syncedConversations.push(conv)
            } else if (!status.drop) {
                remaining.push(latestRecord)
            }
        }
    }

    if (remaining.length === 0) {
        delete allPending[userKey]
    } else {
        allPending[userKey] = remaining
    }
    saveAllPendingJoins(allPending)

    return syncedConversations
}

export function loadAccountMeta(
    username: string
): Record<string, ConversationMeta> {
    if (!username.trim()) return {}
    try {
        const raw = localStorage.getItem(getMetaStorageKey(username))
        if (!raw) return {}
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === 'object'
            ? (parsed as Record<string, ConversationMeta>)
            : {}
    } catch {
        return {}
    }
}

export function saveAccountMeta(
    username: string,
    meta: Record<string, ConversationMeta>
): void {
    if (!username.trim()) return
    try {
        localStorage.setItem(getMetaStorageKey(username), JSON.stringify(meta))
    } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
    }
}

export function removeConversationMeta(
    username: string,
    type: ConversationType,
    name: string
): void {
    if (!username.trim()) return
    const meta = loadAccountMeta(username)
    const key = getConversationKey(type, name)
    if (key in meta) {
        delete meta[key]
        saveAccountMeta(username, meta)
    }
}

function loadLocalOnlyConversations(username: string): Conversation[] {
    if (!username.trim()) return []
    try {
        const raw = localStorage.getItem(getLocalConvsStorageKey(username))
        if (!raw) return []
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []

        return parsed
            .filter(
                (item): item is Conversation =>
                    Boolean(item) &&
                    typeof item === 'object' &&
                    typeof item.name === 'string' &&
                    item.name.trim().length > 0
            )
            .map((item) => {
                const type: ConversationType = item.type === 1 ? 1 : 0
                const name = item.name.trim()
                return {
                    ...item,
                    id: getStableConversationId(type, name),
                    name,
                    type
                }
            })
    } catch {
        return []
    }
}

function saveLocalOnlyConversations(
    username: string,
    list: Conversation[]
): void {
    if (!username.trim()) return
    try {
        localStorage.setItem(
            getLocalConvsStorageKey(username),
            JSON.stringify(list)
        )
    } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage
    }
}

export function upsertLocalOnlyConversation(
    username: string,
    conversation: Conversation
): void {
    if (!username.trim()) return
    const list = loadLocalOnlyConversations(username)
    const key = getConversationKey(conversation.type, conversation.name)
    const filtered = list.filter(
        (item) => getConversationKey(item.type, item.name) !== key
    )
    filtered.unshift(conversation)
    saveLocalOnlyConversations(username, filtered)
}

export function removeLocalOnlyConversation(
    username: string,
    type: ConversationType,
    name: string
): void {
    if (!username.trim()) return
    const list = loadLocalOnlyConversations(username)
    const key = getConversationKey(type, name)
    const filtered = list.filter(
        (item) => getConversationKey(item.type, item.name) !== key
    )
    if (filtered.length !== list.length) {
        saveLocalOnlyConversations(username, filtered)
    }
}

// Gộp danh sách GET_USER_LIST từ server với metadata/hội thoại mới tạo và thông tin nhóm dùng chung
export function mergeServerWithAccountStorage(
    serverList: Conversation[],
    username: string
): Conversation[] {
    const metaMap = loadAccountMeta(username)
    const localOnlyList = loadLocalOnlyConversations(username)
    const sharedGroups = loadSharedGroups()
    const mergedMap = new Map<string, Conversation>()

    const resolveGroupFields = (
        key: string,
        item: Conversation,
        cached?: ConversationMeta
    ): Conversation => {
        const shared = item.type === 1 ? sharedGroups[key] : undefined
        const sharedOtherMembers = shared
            ? getOtherGroupMembers(shared.members, username)
            : undefined
        const members = shared
            ? sharedOtherMembers
            : (cached?.members ?? item.members)
        const owner = shared?.createdBy || cached?.owner || item.owner
        const defaultGroupPreview =
            shared && shared.members.length > 1
                ? `Nhóm gồm ${shared.members.length} thành viên`
                : ''
        const lastMessage =
            cached?.lastMessage || item.lastMessage || defaultGroupPreview

        const newerTime =
            cached?.lastMessageTime &&
            (!item.lastMessageTime ||
                cached.lastMessageTime > item.lastMessageTime)
                ? cached.lastMessageTime
                : item.lastMessageTime

        return {
            ...item,
            lastMessage,
            lastMessageTime: newerTime,
            unreadCount: cached?.unreadCount ?? item.unreadCount,
            members,
            owner
        }
    }

    for (const item of serverList) {
        const key = getConversationKey(item.type, item.name)
        mergedMap.set(key, resolveGroupFields(key, item, metaMap[key]))
    }

    // Giữ lại các cuộc trò chuyện riêng do tài khoản này mới tạo/nhận mà server chưa kịp trả trong GET_USER_LIST
    const remainingLocalOnly: Conversation[] = []
    for (const localItem of localOnlyList) {
        const key = getConversationKey(localItem.type, localItem.name)
        if (!mergedMap.has(key)) {
            mergedMap.set(
                key,
                resolveGroupFields(key, localItem, metaMap[key])
            )
            remainingLocalOnly.push(localItem)
        }
    }

    if (remainingLocalOnly.length !== localOnlyList.length) {
        saveLocalOnlyConversations(username, remainingLocalOnly)
    }

    return Array.from(mergedMap.values()).sort((a, b) => {
        if (a.lastMessageTime && b.lastMessageTime) {
            return b.lastMessageTime.localeCompare(a.lastMessageTime)
        }
        if (a.lastMessageTime) return -1
        if (b.lastMessageTime) return 1
        return 0
    })
}

// Gọi JOIN_ROOM cho các nhóm được mời, tải GET_USER_LIST từ backend và đồng bộ vào Redux
export async function syncAccountConversations(
    dispatch: AppDispatch,
    username: string,
    shouldApply: () => boolean = () => true
): Promise<void> {
    dispatch(setConversationOwner(username))
    dispatch(setConversationsLoading(true))

    try {
        await syncPendingGroupsForUser(username)
        if (!shouldApply()) return

        const serverList = await getUserList(username)
        if (!shouldApply()) return

        const merged = mergeServerWithAccountStorage(serverList, username)
        dispatch(setConversations(merged))
    } catch (err) {
        if (!shouldApply()) return

        const message =
            err instanceof Error
                ? err.message
                : 'Không thể tải danh sách cuộc trò chuyện'
        dispatch(setConversationsError(message))
    }
}

// Lắng nghe đồng bộ nhóm mới theo thời gian thực giữa các tab của cùng trình duyệt
export function subscribeGroupSync(
    dispatch: AppDispatch,
    username: string
): () => void {
    const trimmedUser = username.trim()
    if (!trimmedUser) return () => {}

    let syncing = false

    const handleSyncSignal = async () => {
        if (syncing) return
        syncing = true
        try {
            const newlyJoined = await syncPendingGroupsForUser(trimmedUser)
            for (const conv of newlyJoined) {
                dispatch(addConversation(conv))
            }

            if (newlyJoined.length > 0) {
                const serverList = await getUserList(trimmedUser)
                const merged = mergeServerWithAccountStorage(
                    serverList,
                    trimmedUser
                )
                dispatch(setConversations(merged))
            }
        } catch {
            // Bỏ qua nếu đồng bộ nền tạm thời thất bại
        } finally {
            syncing = false
        }
    }

    const handleGroupLeftSignal = (groupName: string, actor?: string) => {
        const trimmedGroup = groupName.trim()
        if (!trimmedGroup) return

        if (actor && actor.trim().toLowerCase() === trimmedUser.toLowerCase()) {
            dispatch(
                removeConversation(getStableConversationId(1, trimmedGroup))
            )
            return
        }

        const key = getConversationKey(1, trimmedGroup)
        const sharedRecord = loadSharedGroups()[key]
        if (!sharedRecord) return

        dispatch(
            addConversation({
                id: getStableConversationId(1, trimmedGroup),
                name: sharedRecord.name,
                type: 1,
                lastMessage: '',
                lastMessageTime: '',
                unreadCount: 0,
                members: getOtherGroupMembers(
                    sharedRecord.members,
                    trimmedUser
                ),
                owner: sharedRecord.createdBy || undefined
            })
        )
    }

    const handleStorageEvent = (event: StorageEvent) => {
        if (
            event.key === PENDING_JOINS_KEY ||
            event.key === SHARED_GROUPS_KEY
        ) {
            handleSyncSignal()
        }
    }

    window.addEventListener('storage', handleStorageEvent)

    let channel: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
        try {
            channel = new BroadcastChannel(GROUP_SYNC_CHANNEL)
            channel.onmessage = (event: MessageEvent) => {
                const payload = event.data as
                    | { type?: string; groupName?: string; actor?: string }
                    | undefined
                if (payload?.type === 'GROUP_LEFT' && payload.groupName) {
                    handleGroupLeftSignal(payload.groupName, payload.actor)
                    return
                }
                handleSyncSignal()
            }
        } catch {
            channel = null
        }
    }

    return () => {
        window.removeEventListener('storage', handleStorageEvent)
        channel?.close()
    }
}
