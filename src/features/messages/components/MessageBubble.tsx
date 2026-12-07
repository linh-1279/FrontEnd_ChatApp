import type { ChatMessage } from '../messageTypes'
import { parseFormattedMessage } from '../messageFormat'
import '../messages.css'

type MessageBubbleProps = {
    message: ChatMessage
    currentUserName: string
}

function MessageBubble({
    message,
    currentUserName
}: MessageBubbleProps) {
    const isMine = message.name === currentUserName
    const formatted = parseFormattedMessage(message.mes)

    const getTextTransform = () => {
        if (!formatted || formatted.kind !== 'rich') return 'none'
        if (formatted.textCase === 'upper') return 'uppercase'
        if (formatted.textCase === 'lower') return 'lowercase'
        return 'none'
    }

    return (
        <div className={`message-row ${isMine ? 'message-row--mine' : 'message-row--other'}`}>
            {!isMine && (
                <div className="message-sender">
                    {message.name}
                </div>
            )}

            <div className="message-bubble">
                {formatted?.kind === 'rich' && (
                    <p
                        className="message-content"
                        style={{
                            textTransform: getTextTransform(),
                            fontSize: `${formatted.fontSize}px`
                        }}
                    >
                        {formatted.text}
                    </p>
                )}

                {formatted?.kind === 'sticker' && (
                    <div className="message-sticker">
                        {formatted.sticker}
                    </div>
                )}

                {formatted?.kind === 'image' && (
                    <img
                        className="message-image"
                        src={formatted.url}
                        alt="Hình ảnh"
                    />
                )}

                {formatted?.kind === 'video' && (
                    <video
                        className="message-video"
                        src={formatted.url}
                        controls
                    />
                )}

                {!formatted && (
                    <p className="message-content">
                        {message.mes}
                    </p>
                )}

                <time className="message-time">
                    {message.createAt}
                </time>
            </div>
        </div>
    )
}

export default MessageBubble