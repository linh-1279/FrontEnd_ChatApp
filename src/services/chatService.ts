import {
    sendWebSocketEvent,
    sendWebSocketOnly,
    subscribeSocketEvent
} from './socket'
import type { WebSocketResponse } from './socket'
import { reLoginAccount } from './authService'
import type { ChatMessage } from '../features/messages/messageTypes'
import type {
    Conversation,
    ConversationType
} from '../features/conversations/conversationSlice'

// Dữ liệu từng mục mà server trả về trong sự kiện GET_USER_LIST
type UserListItem = {
    name?: unknown
    type?: unknown
    actionTime?: unknown
}

// Dữ liệu tin nhắn realtime mà server đẩy về trong sự kiện SEND_CHAT
type IncomingChatData = {
    id?: number
    name?: string
    to?: string
    mes?: string
    createAt?: string
    type?: number
}

let pendingReLoginPromise: Promise<void> | null = null

// Tạo chuỗi thời gian hiện tại theo định dạng YYYY-MM-DD HH:mm:ss giống server
export function formatCurrentTime(): string {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')

    return (
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
        `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    )
}

// Tạo ID số ổn định duy nhất theo loại và tên hội thoại để không bị lệch khi reload danh sách
export function getStableConversationId(
    type: ConversationType,
    name: string
): number {
    const key = `${type}:${name.trim().toLowerCase()}`
    let h1 = 0x811c9dc5
    let h2 = 0x9e3779b9

    for (let i = 0; i < key.length; i++) {
        const ch = key.charCodeAt(i)
        h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0
        h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0
    }

    return (h1 & 0xfffff) * 0x100000000 + h2 + 1
}

// Lấy thông báo lỗi từ phản hồi của server nếu có
function getErrorMessage(
    response: WebSocketResponse,
    defaultMessage: string
): string {
    if (typeof response.mes === 'string' && response.mes.trim()) {
        return response.mes
    }

    return defaultMessage
}

function isAuthRequiredMessage(message: string): boolean {
    return /not\s*login|chưa được xác thực|chưa đăng nhập/i.test(message)
}

// Tự động RE_LOGIN bằng mã phiên trong localStorage nếu WebSocket bị mất xác thực do rớt kết nối
async function ensureReLogin(): Promise<boolean> {
    if (pendingReLoginPromise) {
        await pendingReLoginPromise
        return true
    }

    const username = localStorage.getItem('username')?.trim()
    const code = localStorage.getItem('RE_LOGIN_CODE')?.trim()
    if (!username || !code) {
        return false
    }

    pendingReLoginPromise = (async () => {
        const res = await reLoginAccount(username, code)
        localStorage.setItem('RE_LOGIN_CODE', res.RE_LOGIN_CODE)
    })()

    try {
        await pendingReLoginPromise
        return true
    } finally {
        pendingReLoginPromise = null
    }
}

async function sendAuthedWebSocketEvent(
    event: string,
    data?: object,
    timeoutMs: number = 15000
): Promise<WebSocketResponse> {
    try {
        const response = await sendWebSocketEvent(event, data, timeoutMs)
        if (
            response.status !== 'success' &&
            typeof response.mes === 'string' &&
            isAuthRequiredMessage(response.mes)
        ) {
            const recovered = await ensureReLogin()
            if (recovered) {
                return await sendWebSocketEvent(event, data, timeoutMs)
            }
        }
        return response
    } catch (err) {
        if (err instanceof Error && isAuthRequiredMessage(err.message)) {
            const recovered = await ensureReLogin()
            if (recovered) {
                return await sendWebSocketEvent(event, data, timeoutMs)
            }
        }
        throw err
    }
}

// Lấy danh sách người đã chat và phòng chat gần đây của tài khoản hiện tại
export async function getUserList(
    currentUserName?: string
): Promise<Conversation[]> {
    const response = await sendAuthedWebSocketEvent('GET_USER_LIST', {})

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tải danh sách cuộc trò chuyện')
        )
    }

    // Nếu server không trả về mảng thì trả về danh sách rỗng
    if (!Array.isArray(response.data)) {
        return []
    }

    const items = response.data as UserListItem[]
    const normalizedSelf = currentUserName?.trim().toLowerCase() ?? ''
    const dedupMap = new Map<string, Conversation>()

    for (const item of items) {
        if (!item || typeof item.name !== 'string') continue

        const trimmedName = item.name.trim()
        if (!trimmedName) continue

        const type: ConversationType = item.type === 1 ? 1 : 0

        // Không hiển thị cuộc trò chuyện cá nhân với chính mình
        if (
            type === 0 &&
            normalizedSelf &&
            trimmedName.toLowerCase() === normalizedSelf
        ) {
            continue
        }

        const actionTime =
            typeof item.actionTime === 'string' ? item.actionTime : ''
        const key = `${type}:${trimmedName.toLowerCase()}`
        const existing = dedupMap.get(key)

        if (existing) {
            if (
                actionTime &&
                (!existing.lastMessageTime ||
                    actionTime > existing.lastMessageTime)
            ) {
                existing.lastMessageTime = actionTime
            }
            continue
        }

        dedupMap.set(key, {
            id: getStableConversationId(type, trimmedName),
            name: trimmedName,
            type,
            lastMessage: '',
            lastMessageTime: actionTime,
            unreadCount: 0
        })
    }

    return Array.from(dedupMap.values())
}

type RoomUserItem = {
    id?: unknown
    name?: unknown
}

export type RoomChatHistoryResult = {
    messages: ChatMessage[]
    members: string[]
    owner?: string
}

export type RoomInfoResult = {
    owner?: string
    members: string[]
}

function parseRoomMetadata(rawData: unknown): RoomInfoResult {
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
        return { members: [] }
    }

    const roomData = rawData as {
        own?: unknown
        userList?: RoomUserItem[]
    }

    const owner =
        typeof roomData.own === 'string' && roomData.own.trim()
            ? roomData.own.trim()
            : undefined

    const memberSet = new Set<string>()
    const uniqueMembers: string[] = []
    const addMember = (candidate: unknown) => {
        if (typeof candidate !== 'string') return
        const trimmed = candidate.trim()
        if (!trimmed) return
        const lower = trimmed.toLowerCase()
        if (memberSet.has(lower)) return
        memberSet.add(lower)
        uniqueMembers.push(trimmed)
    }

    // Server không đưa own vào userList nên luôn bổ sung chủ phòng vào danh sách thành viên
    addMember(owner)
    if (Array.isArray(roomData.userList)) {
        for (const userItem of roomData.userList) {
            addMember(userItem?.name)
        }
    }

    return { owner, members: uniqueMembers }
}

function parseRoomHistoryResponse(
    response: WebSocketResponse
): RoomChatHistoryResult {
    let rawMessages: ChatMessage[] = []
    let owner: string | undefined
    let members: string[] = []

    // Chat 1-1 server trả về mảng trực tiếp trong data
    if (Array.isArray(response.data)) {
        rawMessages = response.data as ChatMessage[]
    } else if (response.data && typeof response.data === 'object') {
        // Chat nhóm server có thể trả mảng trong chatData hoặc chatMess, kèm userList và own
        const roomData = response.data as {
            chatData?: ChatMessage[]
            chatMess?: ChatMessage[]
        }

        if (Array.isArray(roomData.chatData)) {
            rawMessages = roomData.chatData
        } else if (Array.isArray(roomData.chatMess)) {
            rawMessages = roomData.chatMess
        }

        const metadata = parseRoomMetadata(response.data)
        owner = metadata.owner
        members = metadata.members
    }

    // Sắp xếp tin nhắn cũ lên trên, tin mới xuống dưới
    const messages = [...rawMessages].sort(
        (a, b) => a.createAt.localeCompare(b.createAt) || a.id - b.id
    )

    return { messages, members, owner }
}

// Lấy lịch sử tin nhắn và danh sách thành viên hiện tại của một nhóm chat
export async function getRoomChatHistory(
    name: string,
    page: number = 1
): Promise<RoomChatHistoryResult> {
    const response = await sendAuthedWebSocketEvent('GET_ROOM_CHAT_MES', {
        name,
        page
    })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tải lịch sử tin nhắn')
        )
    }

    return parseRoomHistoryResponse(response)
}

// Lấy lịch sử tin nhắn của một người hoặc một phòng theo số trang (50 tin/trang)
export async function getChatMessages(
    name: string,
    conversationType: ConversationType,
    page: number = 1
): Promise<ChatMessage[]> {
    // Chat nhóm dùng GET_ROOM_CHAT_MES, chat cá nhân dùng GET_PEOPLE_CHAT_MES
    const eventName =
        conversationType === 1
            ? 'GET_ROOM_CHAT_MES'
            : 'GET_PEOPLE_CHAT_MES'

    const response = await sendAuthedWebSocketEvent(eventName, {
        name,
        page
    })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tải lịch sử tin nhắn')
        )
    }

    return parseRoomHistoryResponse(response).messages
}

// Gửi tin nhắn qua WebSocket (không chờ response vì server chỉ forward cho người nhận)
export async function sendChatMessage(
    to: string,
    mes: string,
    conversationType: ConversationType
): Promise<void> {
    // Request yêu cầu type dạng chuỗi 'people' hoặc 'room'
    const apiType = conversationType === 1 ? 'room' : 'people'

    await sendWebSocketOnly('SEND_CHAT', {
        type: apiType,
        to,
        mes
    })
}

// Lắng nghe tin nhắn mới do server chủ động đẩy về qua WebSocket
export function subscribeIncomingMessages(
    onMessage: (message: ChatMessage) => void
): () => void {
    return subscribeSocketEvent('SEND_CHAT', (response) => {
        if (response.status !== 'success') return
        if (!response.data || typeof response.data !== 'object') return

        const data = response.data as IncomingChatData
        if (
            typeof data.name !== 'string' ||
            typeof data.to !== 'string' ||
            typeof data.mes !== 'string'
        ) {
            return
        }

        // Chuyển dữ liệu server gửi về thành đúng kiểu ChatMessage để đưa vào Redux
        const newMessage: ChatMessage = {
            id:
                typeof data.id === 'number' && data.id > 0
                    ? data.id
                    : Date.now() + Math.floor(Math.random() * 1000),
            name: data.name,
            to: data.to,
            mes: data.mes,
            createAt:
                typeof data.createAt === 'string'
                    ? data.createAt
                    : formatCurrentTime(),
            type: data.type === 1 ? 1 : 0
        }

        onMessage(newMessage)
    })
}

// Kiểm tra tài khoản người dùng có tồn tại trên hệ thống hay không
export async function checkUserExist(user: string): Promise<boolean> {
    try {
        const response = await sendAuthedWebSocketEvent(
            'CHECK_USER_EXIST',
            { user },
            4000
        )

        if (response.status !== 'success') {
            throw new Error(
                getErrorMessage(response, 'Không tìm thấy người dùng này')
            )
        }

        if (typeof response.data === 'boolean') {
            return response.data
        }

        if (
            response.data &&
            typeof response.data === 'object' &&
            'status' in response.data
        ) {
            return Boolean((response.data as { status: unknown }).status)
        }

        return true
    } catch (err) {
        // Nếu server không phản hồi sự kiện CHECK_USER_EXIST (timeout), bỏ qua kiểm tra để không chặn luồng nhắn tin
        if (err instanceof Error && err.message === 'Server phản hồi lâu') {
            return true
        }
        throw err
    }
}

// Kiểm tra người dùng có đang trực tuyến hay không (chat 1-1)
export async function checkUserOnline(user: string): Promise<boolean> {
    try {
        const response = await sendAuthedWebSocketEvent(
            'CHECK_USER_ONLINE',
            { user },
            4000
        )

        if (response.status !== 'success') {
            return false
        }

        if (typeof response.data === 'boolean') {
            return response.data
        }

        if (
            response.data &&
            typeof response.data === 'object' &&
            'status' in response.data
        ) {
            return Boolean((response.data as { status: unknown }).status)
        }

        return false
    } catch {
        return false
    }
}

// Tạo nhóm chat mới trên server
export async function createRoom(name: string): Promise<void> {
    const response = await sendAuthedWebSocketEvent('CREATE_ROOM', { name })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tạo nhóm chat')
        )
    }
}

// Tham gia một nhóm chat đã tồn tại trên server
export async function joinRoom(name: string): Promise<RoomInfoResult> {
    const response = await sendAuthedWebSocketEvent('JOIN_ROOM', { name })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tham gia nhóm chat')
        )
    }

    return parseRoomMetadata(response.data)
}

// Rời một nhóm chat (backend từ chối nếu người dùng là chủ phòng hoặc không còn là thành viên)
export async function outRoom(name: string): Promise<void> {
    const response = await sendAuthedWebSocketEvent('OUT_ROOM', { name })

    if (response.status !== 'success') {
        const rawMessage = getErrorMessage(
            response,
            'Không thể rời nhóm chat'
        )
        if (/room owner|not a member/i.test(rawMessage)) {
            throw new Error(
                'Không thể rời nhóm: chủ phòng không thể rời nhóm hoặc bạn không còn là thành viên'
            )
        }
        throw new Error(rawMessage)
    }
}
