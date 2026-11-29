import type { Conversation } from "../conversationSlice";

type Props = {
    conversation: Conversation
    selected: boolean
    onClick: () => void
}

function ConversationItem({ conversation, selected, onClick }: Props){
    return (
        <div className={
            ` conversation-item ${selected ? 'active' : ''}`}
            onClick={onClick}>
                <div className="conversation-avatar">
                    {conversation.name.charAt(0).toUpperCase()}
                </div>

                <div className="conversation-item-content">
                    <div className="conversation-item-top">
                        <span className="conversation-name">
                            {conversation.name}
                        </span>

                        <span className="conversation-item">
                            {conversation.actionTime || ''}
                        </span>
                    </div>

                    <div className="conversation-message">
                        {conversation.type === 1 ? 'Phòng chat' : 'Trò chuyện cá nhân'}
                    </div>
                </div>
        </div>
)}

export default ConversationItem
