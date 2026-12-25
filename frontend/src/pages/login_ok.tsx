import { useEffect, useState } from "react";
import { AddFriendModal } from "@/components/chat/AddFriendModal";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { CreateGroupModal } from "@/components/chat/CreateGroupModal";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { useSocketStore } from "@/stores/useSocketStore";

const LoginOkPage = () => {
  const accessToken = useAuthStore((s) => s.accessToken);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const fetchFriends = useFriendStore((s) => s.fetchFriends);
  const fetchRequests = useFriendStore((s) => s.fetchRequests);

  const connectSocket = useSocketStore((s) => s.connectSocket);
  const disconnectSocket = useSocketStore((s) => s.disconnectSocket);
  const socketConnected = useSocketStore((s) => s.connected);
  const joinConversation = useSocketStore((s) => s.joinConversation);
  const leaveConversation = useSocketStore((s) => s.leaveConversation);

  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [showMobileChat, setShowMobileChat] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetchConversations(),
      fetchFriends(),
      fetchRequests(),
    ]);
  }, [fetchConversations, fetchFriends, fetchRequests]);

  useEffect(() => {
    if (!accessToken) return;
    connectSocket(accessToken);
    return () => {
      disconnectSocket();
    };
  }, [accessToken, connectSocket, disconnectSocket]);

  useEffect(() => {
    if (!activeConversationId || !socketConnected) return;
    joinConversation(activeConversationId);
    return () => {
      leaveConversation(activeConversationId);
    };
  }, [activeConversationId, socketConnected, joinConversation, leaveConversation]);

  const handleSelectConversation = () => {
    setShowMobileChat(true);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-moji-surface">
      <ChatSidebar
        onOpenAddFriend={() => setAddFriendOpen(true)}
        onOpenCreateGroup={() => setCreateGroupOpen(true)}
        onSelectConversation={handleSelectConversation}
        className={cn(
          "w-full shrink-0 border-r border-border/70 md:w-80 lg:w-96",
          showMobileChat ? "hidden md:flex" : "flex"
        )}
      />

      <ChatWindow
        onBack={() => setShowMobileChat(false)}
        className={cn(
          "min-w-0 flex-1",
          showMobileChat ? "flex" : "hidden md:flex"
        )}
      />

      <AddFriendModal open={addFriendOpen} onOpenChange={setAddFriendOpen} />
      <CreateGroupModal
        open={createGroupOpen}
        onOpenChange={setCreateGroupOpen}
        onCreated={() => setShowMobileChat(true)}
      />
    </div>
  );
};

export default LoginOkPage;
