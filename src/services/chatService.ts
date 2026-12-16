import {
    sendWebSocketEvent,
    sendWebSocketOnly,
    subscribeSocketEvent
} from './socket'
import type { WebSocketResponse } from './socket'
import type { ChatMessage } from '../features/messages/messageTypes'
import type {
    Conversation,
    ConversationType
} from '../features/conversations/conversationSlice'

// Dữ liệu từng mục mà server trả về trong sự kiện GET_USER_LIST
type UserListItem = {
    name: string
    type: number
    actionTime?: string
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

// Tạo chuỗi thời gian hiện tại theo định dạng YYYY-MM-DD HH:mm:ss giống server
export function formatCurrentTime(): string {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')

    return (
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
        `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    )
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

// Lấy danh sách người đã chat và phòng chat gần đây
export async function getUserList(): Promise<Conversation[]> {
    const response = await sendWebSocketEvent('GET_USER_LIST', {})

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

    // Chuyển dữ liệu từ API sang đúng kiểu Conversation của Redux
    return items.map((item, index) => ({
        id: index + 1,
        name: item.name,
        type: item.type === 1 ? 1 : 0,
        lastMessage: '',
        lastMessageTime: item.actionTime ?? '',
        unreadCount: 0
    }))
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

    const response = await sendWebSocketEvent(eventName, {
        name,
        page
    })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tải lịch sử tin nhắn')
        )
    }

    let rawMessages: ChatMessage[] = []

    // Chat 1-1 server trả về mảng trực tiếp trong data
    if (Array.isArray(response.data)) {
        rawMessages = response.data as ChatMessage[]
    } else if (response.data && typeof response.data === 'object') {
        // Chat nhóm server có thể trả mảng trong chatData hoặc chatMess
        const roomData = response.data as {
            chatData?: ChatMessage[]
            chatMess?: ChatMessage[]
        }

        if (Array.isArray(roomData.chatData)) {
            rawMessages = roomData.chatData
        } else if (Array.isArray(roomData.chatMess)) {
            rawMessages = roomData.chatMess
        }
    }

    // Sắp xếp tin nhắn cũ lên trên, tin mới xuống dưới
    return [...rawMessages].sort(
        (a, b) => a.createAt.localeCompare(b.createAt) || a.id - b.id
    )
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
        const response = await sendWebSocketEvent(
            'CHAT_CHECK_USER_EXIST',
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
        const response = await sendWebSocketEvent(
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
    const response = await sendWebSocketEvent('CREATE_ROOM', { name })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tạo nhóm chat')
        )
    }
}

// Tham gia một nhóm chat đã tồn tại trên server
export async function joinRoom(name: string): Promise<void> {
    const response = await sendWebSocketEvent('JOIN_ROOM', { name })

    if (response.status !== 'success') {
        throw new Error(
            getErrorMessage(response, 'Không thể tham gia nhóm chat')
        )
    }
}