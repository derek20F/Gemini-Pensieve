import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/language";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MessageSquare, MoreVertical, Pin, PinOff, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export interface Conversation {
  id: string;
  title: string;
  updated_at: string;
  pinned: boolean;
}

interface ConversationItemProps {
  conversation: Conversation;
  isActive: boolean;
  onDelete: (id: string) => void;
  onUpdate: () => void;
}

export function ConversationItem({ conversation, isActive, onDelete, onUpdate }: ConversationItemProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(conversation.title);
  const [renaming, setRenaming] = useState(false);

  const handleRename = async () => {
    if (!renameValue.trim()) return;
    setRenaming(true);
    try {
      const { error } = await supabase
        .from("conversations")
        .update({ title: renameValue.trim() } as any)
        .eq("id", conversation.id);

      if (error) throw error;
      toast.success(t.chat_rename_success);
      onUpdate();
    } catch {
      toast.error(t.chat_rename_error);
    } finally {
      setRenaming(false);
      setRenameOpen(false);
    }
  };

  const handlePin = async () => {
    try {
      const { error } = await (supabase
        .from("conversations") as any)
        .update({ pinned: !conversation.pinned })
        .eq("id", conversation.id);

      if (error) throw error;
      toast.success(conversation.pinned ? t.chat_unpin_success : t.chat_pin_success);
      onUpdate();
    } catch {
      toast.error(t.chat_pin_error);
    }
  };

  return (
    <>
      <div
        className={cn(
          "group grid items-center w-full rounded-md hover:bg-primary/10 transition-colors",
          isActive && "bg-primary/15"
        )}
        style={{ gridTemplateColumns: '1fr 28px' }}
      >
        <button
          className="flex items-center text-left py-2 px-3 min-w-0 overflow-hidden hover:text-primary transition-colors"
          onClick={() => navigate(`/chat/${conversation.id}`)}
        >
          {conversation.pinned ? (
            <Pin className="w-4 h-4 mr-2 shrink-0 text-primary" />
          ) : (
            <MessageSquare className="w-4 h-4 mr-2 shrink-0" />
          )}
          <span className="truncate text-sm">{conversation.title}</span>
        </button>

        <div className="flex items-center justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="h-7 w-7 inline-flex items-center justify-center rounded-md text-sidebar-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={handlePin}>
                {conversation.pinned ? (
                  <PinOff className="w-4 h-4 mr-2" />
                ) : (
                  <Pin className="w-4 h-4 mr-2" />
                )}
                {conversation.pinned ? t.chat_unpin : t.chat_pin}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => {
                setRenameValue(conversation.title);
                setRenameOpen(true);
              }}>
                <Pencil className="w-4 h-4 mr-2" />
                {t.chat_rename}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDelete(conversation.id)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {t.chat_delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>{t.chat_rename}</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleRename()}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              {t.cancel}
            </Button>
            <Button onClick={handleRename} disabled={renaming || !renameValue.trim()}>
              {t.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
