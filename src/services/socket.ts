const WS_URL = 'wss://chat.longapp.io.vn/chat/chat'

// Kiểu dữ liệu chung mà server trả về qua WebSocket
export type WebSocketResponse = {
    event?: string
    status?: string
    data?: unknown
    mes?: string
    [key: string]: unknown
}

// Lưu thông tin các request đang chờ server phản hồi
type PendingRequest = {
    requestJson: string
    promise: Promise<WebSocketResponse>
    resolve: (value: WebSocketResponse) => void
    reject: (reason: Error) => void
    timer: ReturnType<typeof setTimeout>
}

// Hàm callback dùng khi muốn lắng nghe sự kiện realtime từ server
type SocketListener = (response: WebSocketResponse) => void

const AUTH_EXEMPT_EVENTS = new Set(['LOGIN', 'RE_LOGIN', 'REGISTER', 'LOGOUT'])

let socket: WebSocket | null = null
let pendingRequest: Record<string, PendingRequest> = {}
const eventListeners: Record<string, SocketListener[]> = {}

// Đóng gói dữ liệu theo đúng cấu trúc API của thầy
function buildRequest(event: string, data?: object) {
    // Một số lệnh như LOGOUT không cần truyền trường data bên trong
    if (data === undefined) {
        return {
            action: 'onchat',
            data: {
                event
            }
        }
    }

    return {
        action: 'onchat',
        data: {
            event,
            data
        }
    }
}

// Dọn sạch toàn bộ request đang chờ kèm thông báo lỗi
function rejectAllPendingRequests(reason: string, excludeEvents?: Set<string>) {
    Object.keys(pendingRequest).forEach((pendingEvent) => {
        if (excludeEvents?.has(pendingEvent)) return

        const request = pendingRequest[pendingEvent]
        if (request) {
            clearTimeout(request.timer)
            request.reject(new Error(reason))
        }
        delete pendingRequest[pendingEvent]
    })
}

// Đóng kết nối WebSocket hiện tại (dùng khi đăng xuất hoặc đổi tài khoản)
export function closeSocket(): void {
    const currentSocket = socket
    socket = null

    rejectAllPendingRequests('Kết nối WebSocket đã được đóng')

    if (
        currentSocket &&
        (currentSocket.readyState === WebSocket.OPEN ||
            currentSocket.readyState === WebSocket.CONNECTING)
    ) {
        currentSocket.close()
    }
}

// Tạo kết nối WebSocket mới hoặc dùng lại kết nối đang mở
function connectSocket(): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
        // Nếu kết nối đang mở sẵn thì dùng lại luôn
        if (socket && socket.readyState === WebSocket.OPEN) {
            resolve(socket)
            return
        }

        // Nếu socket đang trong quá trình kết nối thì chờ mở xong
        if (socket && socket.readyState === WebSocket.CONNECTING) {
            const connectingSocket = socket
            connectingSocket.addEventListener(
                'open',
                () => resolve(connectingSocket),
                { once: true }
            )
            connectingSocket.addEventListener(
                'error',
                () => reject(new Error('Không kết nối được với WebSocket')),
                { once: true }
            )
            connectingSocket.addEventListener(
                'close',
                () => reject(new Error('WebSocket đã đóng kết nối')),
                { once: true }
            )
            return
        }

        // Khởi tạo kết nối WebSocket tới server
        const ws = new WebSocket(WS_URL)
        socket = ws

        ws.onopen = () => {
            if (socket !== ws) {
                ws.close()
                reject(new Error('Kết nối WebSocket đã bị thay thế'))
                return
            }
            console.log('Đã kết nối WebSocket')
            resolve(ws)
        }

        // Xử lý mỗi khi server gửi dữ liệu về
        ws.onmessage = (message) => {
            if (socket !== ws) return

            try {
                const response = JSON.parse(message.data) as WebSocketResponse
                console.log('Nhận dữ liệu từ server:', response)
                const event = response.event

                if (!event) return

                // Nếu server trả về AUTH lỗi (ví dụ User not Login), hủy ngay các request đang chờ thay vì chờ timeout 15s
                if (event === 'AUTH' && response.status === 'error') {
                    const authMessage =
                        typeof response.mes === 'string' && response.mes.trim()
                            ? response.mes
                            : 'Phiên đăng nhập chưa được xác thực'
                    rejectAllPendingRequests(authMessage, AUTH_EXEMPT_EVENTS)
                }

                // Nếu có request đang chờ phản hồi của event này thì trả kết quả về
                const request = pendingRequest[event]
                if (request) {
                    clearTimeout(request.timer)
                    request.resolve(response)
                    delete pendingRequest[event]
                }

                // Báo cho các hàm đang lắng nghe realtime (như nhận tin nhắn mới)
                const listeners = eventListeners[event]
                if (listeners) {
                    listeners.forEach((callback) => callback(response))
                }
            } catch {
                console.log('Không thể đọc dữ liệu từ Server')
            }
        }

        ws.onerror = () => {
            if (socket === ws && ws.readyState !== WebSocket.OPEN) {
                socket = null
            }
            reject(new Error('Lỗi kết nối WebSocket'))
        }

        // Khi mất kết nối thì dọn dẹp các request đang chờ
        ws.onclose = (event) => {
            console.log('WebSocket đã đóng kết nối')
            console.log(event.code)
            console.log(event.reason)
            console.log(event.wasClean)
            if (socket === ws) {
                socket = null
                rejectAllPendingRequests('Kết nối WebSocket đã bị đóng')
            }
        }
    })
}

// Gửi request và chờ server trả kết quả (dùng cho LOGIN, GET_USER_LIST, CHAT_PEOPLE_GET_MES)
export async function sendWebSocketEvent(
    event: string,
    data?: object,
    timeoutMs: number = 15000
): Promise<WebSocketResponse> {
    const ws = await connectSocket()
    const requestJson = JSON.stringify(buildRequest(event, data))

    // Nếu đang gửi đúng yêu cầu y hệt (ví dụ React StrictMode gọi 2 lần) thì dùng chung kết quả
    const existing = pendingRequest[event]
    if (existing && existing.requestJson === requestJson) {
        return existing.promise
    }

    // Nếu cùng event nhưng đổi nội dung khác (ví dụ đổi người chat) thì hủy yêu cầu cũ
    if (existing) {
        clearTimeout(existing.timer)
        existing.reject(new Error('Yêu cầu đã được thay thế'))
        delete pendingRequest[event]
    }

    let resolveFn!: (value: WebSocketResponse) => void
    let rejectFn!: (reason: Error) => void

    const promise = new Promise<WebSocketResponse>((resolve, reject) => {
        resolveFn = resolve
        rejectFn = reject
    })

    // Quá thời gian chờ mà không thấy server trả lời thì báo lỗi timeout
    const timer = setTimeout(() => {
        delete pendingRequest[event]
        rejectFn(new Error('Server phản hồi lâu'))
    }, timeoutMs)

    pendingRequest[event] = {
        requestJson,
        promise,
        resolve: resolveFn,
        reject: rejectFn,
        timer
    }
    try {
        ws.send(requestJson)
    } catch (err) {
        clearTimeout(timer)
        delete pendingRequest[event]
        rejectFn(
            err instanceof Error
                ? err
                : new Error('Không thể gửi yêu cầu qua WebSocket')
        )
    }
    return promise
}

// Gửi sự kiện đi mà không cần chờ phản hồi (dùng cho SEND_CHAT)
export async function sendWebSocketOnly(
    event: string,
    data?: object
): Promise<void> {
    const ws = await connectSocket()
    ws.send(JSON.stringify(buildRequest(event, data)))
}

// Đăng ký lắng nghe sự kiện realtime từ server, trả về hàm để hủy đăng ký khi thoát trang
export function subscribeSocketEvent(
    event: string,
    callback: SocketListener
): () => void {
    if (!eventListeners[event]) {
        eventListeners[event] = []
    }

    eventListeners[event].push(callback)

    return () => {
        eventListeners[event] = eventListeners[event].filter(
            (item) => item !== callback
        )
    }
}
