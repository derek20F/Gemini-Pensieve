// Top 10 world languages by number of speakers
export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", flag: "🇺🇸" },
  { code: "zh", name: "Chinese", nativeName: "中文", flag: "🇨🇳" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", flag: "🇮🇳" },
  { code: "es", name: "Spanish", nativeName: "Español", flag: "🇪🇸" },
  { code: "fr", name: "French", nativeName: "Français", flag: "🇫🇷" },
  { code: "ar", name: "Arabic", nativeName: "العربية", flag: "🇸🇦" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", flag: "🇧🇩" },
  { code: "pt", name: "Portuguese", nativeName: "Português", flag: "🇧🇷" },
  { code: "ru", name: "Russian", nativeName: "Русский", flag: "🇷🇺" },
  { code: "ja", name: "Japanese", nativeName: "日本語", flag: "🇯🇵" },
] as const;

export type LanguageCode = typeof SUPPORTED_LANGUAGES[number]["code"];

export type TranslationKeys = {
  // Common
  loading: string;
  save: string;
  cancel: string;
  next: string;
  previous: string;
  back: string;
  confirm: string;
  
  // Auth
  auth_title: string;
  auth_description: string;
  auth_login: string;
  auth_signup: string;
  auth_email: string;
  auth_password: string;
  auth_logging_in: string;
  auth_signing_up: string;
  
  // Onboarding
  onboarding_title: string;
  onboarding_step: string;
  onboarding_language_title: string;
  onboarding_language_description: string;
  onboarding_name_title: string;
  onboarding_name_description: string;
  onboarding_name_label: string;
  onboarding_name_placeholder: string;
  onboarding_gender_label: string;
  onboarding_gender_male: string;
  onboarding_gender_female: string;
  onboarding_gender_neutral: string;
  onboarding_mbti_title: string;
  onboarding_mbti_description: string;
  onboarding_proactivity_label: string;
  onboarding_proactivity_passive: string;
  onboarding_proactivity_active: string;
  onboarding_appearance_title: string;
  onboarding_appearance_description: string;
  onboarding_appearance_label: string;
  onboarding_appearance_placeholder: string;
  onboarding_generate_avatar: string;
  onboarding_generating: string;
  onboarding_regenerate: string;
  onboarding_profile_title: string;
  onboarding_profile_description: string;
  onboarding_displayname_label: string;
  onboarding_displayname_placeholder: string;
  onboarding_interests_label: string;
  onboarding_interests_placeholder: string;
  onboarding_complete: string;
  onboarding_creating: string;
  
  // Chat
  chat_input_placeholder: string;
  chat_voice_hint: string;
  chat_new_conversation: string;
  chat_today: string;
  chat_yesterday: string;
  chat_this_week: string;
  chat_older: string;
  chat_welcome_message: string;
  chat_history: string;
  chat_conversations: string;
  chat_no_conversations: string;
  chat_say_something: string;
  
  // Navigation
  nav_memory_graph: string;
  nav_settings: string;
  nav_logout: string;
  
  // Chat actions
  chat_rename: string;
  chat_pin: string;
  chat_unpin: string;
  chat_delete: string;
  chat_rename_success: string;
  chat_rename_error: string;
  chat_pin_success: string;
  chat_unpin_success: string;
  chat_pin_error: string;
  
  // Errors
  error_create_conversation: string;
  error_delete_conversation: string;
  success_delete_conversation: string;
  
  // Settings
  settings_title: string;
  settings_description: string;
  settings_interests_tab: string;
  settings_personality_tab: string;
  settings_appearance_tab: string;
  settings_language_tab: string;
  settings_interests_title: string;
  settings_interests_description: string;
  settings_interests_label: string;
  settings_interests_placeholder: string;
  settings_interests_hint: string;
  settings_save_interests: string;
  settings_personality_title: string;
  settings_personality_description: string;
  settings_save_personality: string;
  settings_appearance_title: string;
  settings_appearance_description: string;
  settings_appearance_label: string;
  settings_preview_avatar: string;
  settings_save_appearance: string;
  settings_language_title: string;
  settings_language_description: string;
  
  // Memory Graph
  memories_title: string;
  memories_search_placeholder: string;
  memories_empty: string;
  memories_count: string;
  memories_node_types: string;
  memories_type_person: string;
  memories_type_place: string;
  memories_type_event: string;
  memories_type_preference: string;
  memories_type_fact: string;
  memories_type_temporal: string;
  memories_click_node: string;
  memories_radius_share: string;
  memories_radius_share_desc: string;
  memories_select_center: string;
  memories_share_center: string;
  memories_share_radius: string;
  memories_share_layers: string;
  memories_export_snapshot: string;
  memories_all_memories: string;
  memories_mention_count: string;
  memories_set_as_center: string;
  memories_clear: string;
  memories_center: string;
  memories_no_data: string;
  memories_start_chatting: string;
  memories_interest_prefix: string;
  
  // Live Voice
  live_voice_title: string;
  live_voice_description: string;
  live_voice_connecting: string;
  live_voice_connected: string;
  live_voice_listening: string;
  live_voice_thinking: string;
  live_voice_speaking: string;
  live_voice_error: string;
  live_voice_disconnected: string;
  live_voice_mic_granted: string;
  live_voice_tap_again: string;
  live_voice_interrupt: string;
  live_voice_low_latency: string;
  live_voice_native_audio: string;
  live_voice_interruptible: string;
  live_voice_natural_conversation: string;
  live_voice_thinking_mode: string;
  live_voice_deep_response: string;
  live_voice_show_transcript: string;
  live_voice_hide_transcript: string;
  live_voice_you_said: string;
  live_voice_disclaimer: string;
  live_voice_connection_error: string;
  live_voice_mic_denied: string;
  live_voice_mic_denied_desc: string;
  
  // Toast messages
  toast_success: string;
  toast_error: string;
  toast_avatar_generated: string;
  toast_avatar_error: string;
  toast_interests_updated: string;
  toast_personality_updated: string;
  toast_appearance_updated: string;
  toast_language_updated: string;
  toast_save_error: string;
  
  // Voice input toasts
  voice_input_start: string;
  voice_input_start_desc: string;
  voice_input_mic_denied: string;
  voice_input_mic_denied_desc: string;
  voice_input_speech_error: string;
  voice_input_browser_unsupported: string;
  voice_input_browser_unsupported_desc: string;
  voice_input_mic_error: string;
  voice_input_mic_error_desc: string;
};

const translations: Record<LanguageCode, TranslationKeys> = {
  en: {
    // Common
    loading: "Loading...",
    save: "Save",
    cancel: "Cancel",
    next: "Next",
    previous: "Previous",
    back: "Back",
    confirm: "Confirm",
    
    // Auth
    auth_title: "Welcome",
    auth_description: "Sign in to continue",
    auth_login: "Sign In",
    auth_signup: "Sign Up",
    auth_email: "Email",
    auth_password: "Password",
    auth_logging_in: "Signing in...",
    auth_signing_up: "Signing up...",
    
    // Onboarding
    onboarding_title: "Set Up Your AI Companion",
    onboarding_step: "Step",
    onboarding_language_title: "Choose Your Language",
    onboarding_language_description: "Select your preferred interface language",
    onboarding_name_title: "Name Your AI Companion",
    onboarding_name_description: "Give it a unique name",
    onboarding_name_label: "Name",
    onboarding_name_placeholder: "e.g., Echo, Luna, Buddy...",
    onboarding_gender_label: "Gender Preference",
    onboarding_gender_male: "Masculine",
    onboarding_gender_female: "Feminine",
    onboarding_gender_neutral: "Neutral",
    onboarding_mbti_title: "Choose Personality Type",
    onboarding_mbti_description: "MBTI affects conversation style",
    onboarding_proactivity_label: "Proactivity Level",
    onboarding_proactivity_passive: "🐢 Passive listener",
    onboarding_proactivity_active: "🐕 Active care",
    onboarding_appearance_title: "Design Your Pet Companion",
    onboarding_appearance_description: "Describe your desired look, AI will generate a custom avatar",
    onboarding_appearance_label: "Appearance Description",
    onboarding_appearance_placeholder: "e.g., A fluffy white fox with pink inner ears and sparkling blue eyes, wearing a little star necklace...",
    onboarding_generate_avatar: "Generate Pet Avatar",
    onboarding_generating: "Generating...",
    onboarding_regenerate: "Regenerate",
    onboarding_profile_title: "Tell Us About You",
    onboarding_profile_description: "Help AI understand you better",
    onboarding_displayname_label: "Your Name",
    onboarding_displayname_placeholder: "What should AI call you?",
    onboarding_interests_label: "Interests",
    onboarding_interests_placeholder: "Comma separated, e.g., Music, Travel, Programming",
    onboarding_complete: "Start chatting with",
    onboarding_creating: "Creating...",
    
    // Chat
    chat_input_placeholder: "Type a message...",
    chat_voice_hint: "voice recognition • Enter to send • Shift+Enter for new line",
    chat_new_conversation: "New Chat",
    chat_today: "Today",
    chat_yesterday: "Yesterday",
    chat_this_week: "This Week",
    chat_older: "Older",
    chat_welcome_message: "What would you like to chat about? I'll remember our conversations.",
    chat_history: "Chat History",
    chat_conversations: "conversations",
    chat_no_conversations: "No conversations yet",
    chat_say_something: "Say something to",
    
    // Navigation
    nav_memory_graph: "Memory Graph",
    nav_settings: "Settings",
    nav_logout: "Logout",
    
    // Chat actions
    chat_rename: "Rename",
    chat_pin: "Pin",
    chat_unpin: "Unpin",
    chat_delete: "Delete",
    chat_rename_success: "Conversation renamed",
    chat_rename_error: "Failed to rename conversation",
    chat_pin_success: "Conversation pinned",
    chat_unpin_success: "Conversation unpinned",
    chat_pin_error: "Failed to pin conversation",
    
    // Errors
    error_create_conversation: "Failed to create conversation",
    error_delete_conversation: "Failed to delete conversation",
    success_delete_conversation: "Conversation deleted",
    
    // Settings
    settings_title: "Settings",
    settings_description: "Manage your profile and AI companion",
    settings_interests_tab: "Interests",
    settings_personality_tab: "Personality",
    settings_appearance_tab: "Appearance",
    settings_language_tab: "Language",
    settings_interests_title: "Your Interests",
    settings_interests_description: "Tell AI about your interests for personalized conversations",
    settings_interests_label: "Your Interests",
    settings_interests_placeholder: "Comma separated, e.g., Pokemon, Wine, Music, Programming",
    settings_interests_hint: "e.g., Pokemon battle strategies, wine flavors, music theory...",
    settings_save_interests: "Save Interests",
    settings_personality_title: "'s Personality (MBTI)",
    settings_personality_description: "MBTI type affects AI companion's conversation style",
    settings_save_personality: "Save Personality",
    settings_appearance_title: "'s Appearance",
    settings_appearance_description: "Describe your desired new look, AI will generate a custom avatar",
    settings_appearance_label: "New Appearance Description",
    settings_preview_avatar: "Preview New Avatar",
    settings_save_appearance: "Save Appearance",
    settings_language_title: "Interface Language",
    settings_language_description: "Choose your preferred language for the app interface",
    
    // Memory Graph
    memories_title: "Memory Graph",
    memories_search_placeholder: "Search memories...",
    memories_empty: "No memories yet",
    memories_count: "memories",
    memories_node_types: "Node Types",
    memories_type_person: "Person",
    memories_type_place: "Place",
    memories_type_event: "Event",
    memories_type_preference: "Preference",
    memories_type_fact: "Fact",
    memories_type_temporal: "Temporal",
    memories_click_node: "Click a node to view details",
    memories_radius_share: "Radius Share",
    memories_radius_share_desc: "Select center node and set share range",
    memories_select_center: "Please select a node as share center",
    memories_share_center: "Set as Share Center",
    memories_share_radius: "Share Radius",
    memories_share_layers: "layers",
    memories_export_snapshot: "Export Memory Snapshot",
    memories_all_memories: "All Memories",
    memories_mention_count: "Mentions",
    memories_set_as_center: "Set as Center",
    memories_clear: "Clear",
    memories_center: "Center",
    memories_no_data: "No memory data yet",
    memories_start_chatting: "Start chatting with AI companion to build memories",
    memories_interest_prefix: "User is interested in",
    
    // Toast messages
    toast_success: "Success!",
    toast_error: "Error",
    toast_avatar_generated: "New avatar generated! 🎨",
    toast_avatar_error: "Generation failed, please try again",
    toast_interests_updated: "Interests updated!",
    toast_personality_updated: "Personality updated!",
    toast_appearance_updated: "Appearance updated!",
    toast_language_updated: "Language updated!",
    toast_save_error: "Save failed",
    
    // Voice input toasts
    voice_input_start: "Starting voice input...",
    voice_input_start_desc: "Please speak",
    voice_input_mic_denied: "Microphone permission denied",
    voice_input_mic_denied_desc: "Please allow microphone access in your browser settings",
    voice_input_speech_error: "Speech recognition error",
    voice_input_browser_unsupported: "Your browser doesn't support voice input",
    voice_input_browser_unsupported_desc: "Please use Chrome or Edge browser",
    voice_input_mic_error: "Cannot access microphone",
    voice_input_mic_error_desc: "Please confirm microphone permission is enabled",
    
    // Live Voice
    live_voice_title: "Real-time Voice Call",
    live_voice_description: "Low-latency real-time conversation with",
    live_voice_connecting: "Connecting...",
    live_voice_connected: "Connected",
    live_voice_listening: "Listening...",
    live_voice_thinking: "Thinking...",
    live_voice_speaking: "is speaking",
    live_voice_error: "Connection Error",
    live_voice_disconnected: "Not Connected",
    live_voice_mic_granted: "Microphone permission granted",
    live_voice_tap_again: "Tap again to start voice call",
    live_voice_interrupt: "Interrupt",
    live_voice_low_latency: "Low Latency",
    live_voice_native_audio: "Native Audio Processing",
    live_voice_interruptible: "Interruptible",
    live_voice_natural_conversation: "Natural Conversation",
    live_voice_thinking_mode: "Thinking Mode",
    live_voice_deep_response: "Deep Responses",
    live_voice_show_transcript: "Show Transcript",
    live_voice_hide_transcript: "Hide Transcript",
    live_voice_you_said: "You said:",
    live_voice_disclaimer: "Click to start real-time voice conversation. Requires microphone permission. Conversations will be saved as memories.",
    live_voice_connection_error: "Connection error, please try again",
    live_voice_mic_denied: "Microphone permission denied",
    live_voice_mic_denied_desc: "Please allow microphone access in your browser settings",
  },
  
  zh: {
    // Common
    loading: "載入中...",
    save: "儲存",
    cancel: "取消",
    next: "下一步",
    previous: "上一步",
    back: "返回",
    confirm: "確認",
    
    // Auth
    auth_title: "歡迎",
    auth_description: "登入以繼續",
    auth_login: "登入",
    auth_signup: "註冊",
    auth_email: "電子郵件",
    auth_password: "密碼",
    auth_logging_in: "登入中...",
    auth_signing_up: "註冊中...",
    
    // Onboarding
    onboarding_title: "設定你的 AI 伴侶",
    onboarding_step: "步驟",
    onboarding_language_title: "選擇語言",
    onboarding_language_description: "選擇你偏好的介面語言",
    onboarding_name_title: "為你的 AI 伴侶命名",
    onboarding_name_description: "給它一個專屬的名字",
    onboarding_name_label: "名字",
    onboarding_name_placeholder: "例如：小助、思思、Echo...",
    onboarding_gender_label: "性別傾向",
    onboarding_gender_male: "男性化",
    onboarding_gender_female: "女性化",
    onboarding_gender_neutral: "中性",
    onboarding_mbti_title: "選擇性格類型",
    onboarding_mbti_description: "MBTI 會影響對話風格",
    onboarding_proactivity_label: "主動程度",
    onboarding_proactivity_passive: "🐢 被動傾聽",
    onboarding_proactivity_active: "🐕 主動關心",
    onboarding_appearance_title: "設計你的寵物夥伴",
    onboarding_appearance_description: "描述你想要的外型，AI 會幫你生成專屬頭像",
    onboarding_appearance_label: "外型描述",
    onboarding_appearance_placeholder: "例如：一隻毛茸茸的白色小狐狸，有著粉紅色的耳朵內側和閃亮的藍色眼睛，戴著一個小星星項鍊...",
    onboarding_generate_avatar: "生成寵物頭像",
    onboarding_generating: "生成中...",
    onboarding_regenerate: "重新生成",
    onboarding_profile_title: "告訴我們關於你",
    onboarding_profile_description: "幫助 AI 更好地理解你",
    onboarding_displayname_label: "你的稱呼",
    onboarding_displayname_placeholder: "希望 AI 怎麼稱呼你？",
    onboarding_interests_label: "興趣愛好",
    onboarding_interests_placeholder: "用逗號分隔，如：音樂, 旅行, 程式設計",
    onboarding_complete: "開始與 {} 對話 🐾",
    onboarding_creating: "建立中...",
    
    // Chat
    chat_input_placeholder: "輸入訊息...",
    chat_voice_hint: "語音辨識 • Enter 傳送 • Shift+Enter 換行",
    chat_new_conversation: "新對話",
    chat_today: "今天",
    chat_yesterday: "昨天",
    chat_this_week: "本週",
    chat_older: "更早",
    chat_welcome_message: "有什麼想聊的嗎？我會記住我們的對話。",
    chat_history: "對話紀錄",
    chat_conversations: "則對話",
    chat_no_conversations: "還沒有對話記錄",
    chat_say_something: "和 {} 說些什麼...",
    
    // Navigation
    nav_memory_graph: "記憶圖譜",
    nav_settings: "設定",
    nav_logout: "登出",
    
    // Chat actions
    chat_rename: "重新命名",
    chat_pin: "釘選",
    chat_unpin: "取消釘選",
    chat_delete: "刪除",
    chat_rename_success: "對話已重新命名",
    chat_rename_error: "無法重新命名對話",
    chat_pin_success: "對話已釘選",
    chat_unpin_success: "對話已取消釘選",
    chat_pin_error: "無法釘選對話",
    
    // Errors
    error_create_conversation: "無法建立新對話",
    error_delete_conversation: "無法刪除對話",
    success_delete_conversation: "對話已刪除",
    
    settings_title: "設定",
    settings_description: "管理你的個人資料與 AI 伴侶",
    settings_interests_tab: "興趣",
    settings_personality_tab: "性格",
    settings_appearance_tab: "外型",
    settings_language_tab: "語言",
    settings_interests_title: "興趣愛好",
    settings_interests_description: "告訴 AI 你的興趣，讓對話更加個人化",
    settings_interests_label: "你的興趣",
    settings_interests_placeholder: "用逗號分隔，如：Pokemon, 品酒, 音樂, 程式設計",
    settings_interests_hint: "例如：Pokemon 對戰策略、品酒風味輪、樂理探討...",
    settings_save_interests: "儲存興趣",
    settings_personality_title: " 的性格 (MBTI)",
    settings_personality_description: "MBTI 類型會影響 AI 伴侶的對話風格",
    settings_save_personality: "儲存性格",
    settings_appearance_title: " 的外型",
    settings_appearance_description: "描述你想要的新外型，AI 會幫你生成專屬頭像",
    settings_appearance_label: "新外型描述",
    settings_preview_avatar: "預覽新頭像",
    settings_save_appearance: "儲存外型",
    settings_language_title: "介面語言",
    settings_language_description: "選擇應用程式的顯示語言",
    
    // Memory Graph
    memories_title: "記憶圖譜",
    memories_search_placeholder: "搜尋記憶...",
    memories_empty: "尚無記憶",
    memories_count: "個記憶",
    memories_node_types: "節點類型",
    memories_type_person: "人物",
    memories_type_place: "地點",
    memories_type_event: "事件",
    memories_type_preference: "偏好",
    memories_type_fact: "事實",
    memories_type_temporal: "時間",
    memories_click_node: "點擊節點查看詳細資訊",
    memories_radius_share: "半徑分享",
    memories_radius_share_desc: "選擇中心節點並設定分享範圍",
    memories_select_center: "請先選擇一個節點作為分享中心",
    memories_share_center: "設為分享中心",
    memories_share_radius: "分享半徑",
    memories_share_layers: "層",
    memories_export_snapshot: "導出記憶快照",
    memories_all_memories: "全部記憶",
    memories_mention_count: "提及次數",
    memories_set_as_center: "設為中心",
    memories_clear: "清除",
    memories_center: "中心",
    memories_no_data: "還沒有記憶資料",
    memories_start_chatting: "開始和 AI 伴侶對話來建立記憶",
    memories_interest_prefix: "用戶對",
    
    // Toast messages
    toast_success: "成功！",
    toast_error: "錯誤",
    toast_avatar_generated: "新頭像生成成功！🎨",
    toast_avatar_error: "生成失敗，請再試一次",
    toast_interests_updated: "興趣已更新！",
    toast_personality_updated: "MBTI 已更新！",
    toast_appearance_updated: "外型已更新！",
    toast_language_updated: "語言已更新！",
    toast_save_error: "儲存失敗",
    
    // Voice input toasts
    voice_input_start: "開始語音輸入...",
    voice_input_start_desc: "請說話",
    voice_input_mic_denied: "麥克風權限被拒絕",
    voice_input_mic_denied_desc: "請在瀏覽器設定中允許麥克風存取",
    voice_input_speech_error: "語音辨識錯誤",
    voice_input_browser_unsupported: "您的瀏覽器不支援語音輸入",
    voice_input_browser_unsupported_desc: "請使用 Chrome 或 Edge 瀏覽器",
    voice_input_mic_error: "無法存取麥克風",
    voice_input_mic_error_desc: "請確認麥克風權限已開啟",
    
    // Live Voice
    live_voice_title: "即時語音通話",
    live_voice_description: "與 {name} 進行低延遲即時對話",
    live_voice_connecting: "連線中...",
    live_voice_connected: "已連線",
    live_voice_listening: "正在聆聽...",
    live_voice_thinking: "思考中...",
    live_voice_speaking: "正在說話",
    live_voice_error: "連線錯誤",
    live_voice_disconnected: "未連線",
    live_voice_mic_granted: "麥克風權限已授予",
    live_voice_tap_again: "請再次點擊開始通話",
    live_voice_interrupt: "打斷",
    live_voice_low_latency: "低延遲",
    live_voice_native_audio: "原生音頻處理",
    live_voice_interruptible: "可打斷",
    live_voice_natural_conversation: "自然對話",
    live_voice_thinking_mode: "思考模式",
    live_voice_deep_response: "深度回應",
    live_voice_show_transcript: "顯示對話記錄",
    live_voice_hide_transcript: "隱藏對話記錄",
    live_voice_you_said: "你說:",
    live_voice_disclaimer: "點擊開始即時語音對話。需要麥克風權限。對話內容會自動保存為記憶。",
    live_voice_connection_error: "連線發生錯誤，請重試",
    live_voice_mic_denied: "麥克風權限被拒絕",
    live_voice_mic_denied_desc: "請在瀏覽器設定中允許麥克風存取",
  },
  
  hi: {
    // Common
    loading: "लोड हो रहा है...",
    save: "सहेजें",
    cancel: "रद्द करें",
    next: "अगला",
    previous: "पिछला",
    back: "वापस",
    confirm: "पुष्टि करें",
    
    // Auth
    auth_title: "स्वागत है",
    auth_description: "जारी रखने के लिए साइन इन करें",
    auth_login: "साइन इन",
    auth_signup: "साइन अप",
    auth_email: "ईमेल",
    auth_password: "पासवर्ड",
    auth_logging_in: "साइन इन हो रहा है...",
    auth_signing_up: "साइन अप हो रहा है...",
    
    // Onboarding
    onboarding_title: "अपने AI साथी को सेट करें",
    onboarding_step: "चरण",
    onboarding_language_title: "अपनी भाषा चुनें",
    onboarding_language_description: "अपनी पसंदीदा इंटरफ़ेस भाषा चुनें",
    onboarding_name_title: "अपने AI साथी का नाम रखें",
    onboarding_name_description: "इसे एक अनूठा नाम दें",
    onboarding_name_label: "नाम",
    onboarding_name_placeholder: "जैसे: मित्र, साथी, एको...",
    onboarding_gender_label: "लिंग प्राथमिकता",
    onboarding_gender_male: "पुरुष",
    onboarding_gender_female: "महिला",
    onboarding_gender_neutral: "तटस्थ",
    onboarding_mbti_title: "व्यक्तित्व प्रकार चुनें",
    onboarding_mbti_description: "MBTI बातचीत शैली को प्रभावित करता है",
    onboarding_proactivity_label: "सक्रियता स्तर",
    onboarding_proactivity_passive: "🐢 निष्क्रिय श्रोता",
    onboarding_proactivity_active: "🐕 सक्रिय देखभाल",
    onboarding_appearance_title: "अपने पालतू साथी को डिज़ाइन करें",
    onboarding_appearance_description: "अपना वांछित रूप बताएं, AI एक कस्टम अवतार बनाएगा",
    onboarding_appearance_label: "रूप विवरण",
    onboarding_appearance_placeholder: "जैसे: एक फूली हुई सफेद लोमड़ी जिसके गुलाबी आंतरिक कान और चमकदार नीली आँखें हैं...",
    onboarding_generate_avatar: "पालतू अवतार बनाएं",
    onboarding_generating: "बना रहा है...",
    onboarding_regenerate: "पुनः बनाएं",
    onboarding_profile_title: "अपने बारे में बताएं",
    onboarding_profile_description: "AI को आपको बेहतर समझने में मदद करें",
    onboarding_displayname_label: "आपका नाम",
    onboarding_displayname_placeholder: "AI आपको क्या बुलाए?",
    onboarding_interests_label: "रुचियाँ",
    onboarding_interests_placeholder: "अल्पविराम से अलग, जैसे: संगीत, यात्रा, प्रोग्रामिंग",
    onboarding_complete: "के साथ चैट शुरू करें",
    onboarding_creating: "बना रहा है...",
    
    // Chat
    chat_input_placeholder: "संदेश लिखें...",
    chat_voice_hint: "वॉइस रिकग्निशन • Enter भेजने के लिए • Shift+Enter नई लाइन",
    chat_new_conversation: "नई चैट",
    chat_today: "आज",
    chat_yesterday: "कल",
    chat_this_week: "इस सप्ताह",
    chat_older: "पुराना",
    chat_welcome_message: "आप किस बारे में बात करना चाहते हैं? मैं हमारी बातचीत याद रखूंगा।",
    chat_history: "चैट इतिहास",
    chat_conversations: "वार्तालाप",
    chat_no_conversations: "अभी तक कोई वार्तालाप नहीं",
    chat_say_something: "{} से कुछ कहें...",
    
    // Navigation
    nav_memory_graph: "मेमोरी ग्राफ",
    nav_settings: "सेटिंग्स",
    nav_logout: "लॉग आउट",
    
    // Chat actions
    chat_rename: "नाम बदलें",
    chat_pin: "पिन करें",
    chat_unpin: "अनपिन करें",
    chat_delete: "हटाएं",
    chat_rename_success: "वार्तालाप का नाम बदला गया",
    chat_rename_error: "वार्तालाप का नाम बदलने में विफल",
    chat_pin_success: "वार्तालाप पिन की गई",
    chat_unpin_success: "वार्तालाप अनपिन की गई",
    chat_pin_error: "वार्तालाप पिन करने में विफल",
    
    // Errors
    error_create_conversation: "वार्तालाप बनाने में विफल",
    error_delete_conversation: "वार्तालाप हटाने में विफल",
    success_delete_conversation: "वार्तालाप हटा दी गई",
    
    settings_title: "सेटिंग्स",
    settings_description: "अपनी प्रोफ़ाइल और AI साथी प्रबंधित करें",
    settings_interests_tab: "रुचियाँ",
    settings_personality_tab: "व्यक्तित्व",
    settings_appearance_tab: "रूप",
    settings_language_tab: "भाषा",
    settings_interests_title: "आपकी रुचियाँ",
    settings_interests_description: "व्यक्तिगत बातचीत के लिए AI को अपनी रुचियाँ बताएं",
    settings_interests_label: "आपकी रुचियाँ",
    settings_interests_placeholder: "अल्पविराम से अलग, जैसे: पोकेमॉन, वाइन, संगीत, प्रोग्रामिंग",
    settings_interests_hint: "जैसे: पोकेमॉन रणनीतियाँ, वाइन स्वाद, संगीत सिद्धांत...",
    settings_save_interests: "रुचियाँ सहेजें",
    settings_personality_title: " का व्यक्तित्व (MBTI)",
    settings_personality_description: "MBTI प्रकार AI साथी की बातचीत शैली को प्रभावित करता है",
    settings_save_personality: "व्यक्तित्व सहेजें",
    settings_appearance_title: " का रूप",
    settings_appearance_description: "अपना वांछित नया रूप बताएं, AI एक कस्टम अवतार बनाएगा",
    settings_appearance_label: "नया रूप विवरण",
    settings_preview_avatar: "नया अवतार देखें",
    settings_save_appearance: "रूप सहेजें",
    settings_language_title: "इंटरफ़ेस भाषा",
    settings_language_description: "ऐप इंटरफ़ेस के लिए अपनी पसंदीदा भाषा चुनें",
    
    // Memory Graph
    memories_title: "मेमोरी ग्राफ",
    memories_search_placeholder: "यादें खोजें...",
    memories_empty: "अभी तक कोई यादें नहीं",
    memories_count: "यादें",
    memories_node_types: "नोड प्रकार",
    memories_type_person: "व्यक्ति",
    memories_type_place: "स्थान",
    memories_type_event: "घटना",
    memories_type_preference: "पसंद",
    memories_type_fact: "तथ्य",
    memories_type_temporal: "समय",
    memories_click_node: "विवरण देखने के लिए नोड पर क्लिक करें",
    memories_radius_share: "रेडियस शेयर",
    memories_radius_share_desc: "केंद्र नोड चुनें और शेयर रेंज सेट करें",
    memories_select_center: "कृपया शेयर केंद्र के रूप में एक नोड चुनें",
    memories_share_center: "शेयर केंद्र के रूप में सेट करें",
    memories_share_radius: "शेयर रेडियस",
    memories_share_layers: "परतें",
    memories_export_snapshot: "मेमोरी स्नैपशॉट निर्यात करें",
    memories_all_memories: "सभी यादें",
    memories_mention_count: "उल्लेख",
    memories_set_as_center: "केंद्र के रूप में सेट करें",
    memories_clear: "साफ़ करें",
    memories_center: "केंद्र",
    memories_no_data: "अभी तक कोई मेमोरी डेटा नहीं",
    memories_start_chatting: "यादें बनाने के लिए AI साथी से बातचीत शुरू करें",
    memories_interest_prefix: "उपयोगकर्ता को रुचि है",
    
    // Toast messages
    toast_success: "सफल!",
    toast_error: "त्रुटि",
    toast_avatar_generated: "नया अवतार बना! 🎨",
    toast_avatar_error: "बनाना विफल, कृपया पुनः प्रयास करें",
    toast_interests_updated: "रुचियाँ अपडेट हुईं!",
    toast_personality_updated: "व्यक्तित्व अपडेट हुआ!",
    toast_appearance_updated: "रूप अपडेट हुआ!",
    toast_language_updated: "भाषा अपडेट हुई!",
    toast_save_error: "सहेजना विफल",
    
    // Voice input toasts
    voice_input_start: "वॉयस इनपुट शुरू हो रहा है...",
    voice_input_start_desc: "कृपया बोलें",
    voice_input_mic_denied: "माइक्रोफ़ोन अनुमति अस्वीकृत",
    voice_input_mic_denied_desc: "कृपया अपनी ब्राउज़र सेटिंग्स में माइक्रोफ़ोन एक्सेस की अनुमति दें",
    voice_input_speech_error: "वाक् पहचान त्रुटि",
    voice_input_browser_unsupported: "आपका ब्राउज़र वॉयस इनपुट का समर्थन नहीं करता",
    voice_input_browser_unsupported_desc: "कृपया Chrome या Edge ब्राउज़र का उपयोग करें",
    voice_input_mic_error: "माइक्रोफ़ोन तक पहुँच नहीं हो सकी",
    voice_input_mic_error_desc: "कृपया सुनिश्चित करें कि माइक्रोफ़ोन अनुमति सक्षम है",
    
    // Live Voice
    live_voice_title: "रीयल-टाइम वॉयस कॉल",
    live_voice_description: "के साथ कम विलंबता वाली रीयल-टाइम बातचीत",
    live_voice_connecting: "कनेक्ट हो रहा है...",
    live_voice_connected: "कनेक्टेड",
    live_voice_listening: "सुन रहा है...",
    live_voice_thinking: "सोच रहा है...",
    live_voice_speaking: "बोल रहा है",
    live_voice_error: "कनेक्शन त्रुटि",
    live_voice_disconnected: "कनेक्ट नहीं",
    live_voice_mic_granted: "माइक्रोफ़ोन अनुमति मिल गई",
    live_voice_tap_again: "वॉयस कॉल शुरू करने के लिए फिर से टैप करें",
    live_voice_interrupt: "बाधित करें",
    live_voice_low_latency: "कम विलंबता",
    live_voice_native_audio: "नेटिव ऑडियो प्रोसेसिंग",
    live_voice_interruptible: "बाधित करने योग्य",
    live_voice_natural_conversation: "प्राकृतिक बातचीत",
    live_voice_thinking_mode: "सोच मोड",
    live_voice_deep_response: "गहरी प्रतिक्रियाएं",
    live_voice_show_transcript: "ट्रांसक्रिप्ट दिखाएं",
    live_voice_hide_transcript: "ट्रांसक्रिप्ट छुपाएं",
    live_voice_you_said: "आपने कहा:",
    live_voice_disclaimer: "रीयल-टाइम वॉयस बातचीत शुरू करने के लिए क्लिक करें। माइक्रोफ़ोन अनुमति आवश्यक है। बातचीत यादों के रूप में सहेजी जाएगी।",
    live_voice_connection_error: "कनेक्शन त्रुटि, कृपया पुनः प्रयास करें",
    live_voice_mic_denied: "माइक्रोफ़ोन अनुमति अस्वीकृत",
    live_voice_mic_denied_desc: "कृपया अपनी ब्राउज़र सेटिंग्स में माइक्रोफ़ोन एक्सेस की अनुमति दें",
  },
  
  es: {
    // Common
    loading: "Cargando...",
    save: "Guardar",
    cancel: "Cancelar",
    next: "Siguiente",
    previous: "Anterior",
    back: "Volver",
    confirm: "Confirmar",
    
    // Auth
    auth_title: "Bienvenido",
    auth_description: "Inicia sesión para continuar",
    auth_login: "Iniciar Sesión",
    auth_signup: "Registrarse",
    auth_email: "Correo electrónico",
    auth_password: "Contraseña",
    auth_logging_in: "Iniciando sesión...",
    auth_signing_up: "Registrando...",
    
    // Onboarding
    onboarding_title: "Configura tu Compañero IA",
    onboarding_step: "Paso",
    onboarding_language_title: "Elige tu Idioma",
    onboarding_language_description: "Selecciona tu idioma de interfaz preferido",
    onboarding_name_title: "Nombra a tu Compañero IA",
    onboarding_name_description: "Dale un nombre único",
    onboarding_name_label: "Nombre",
    onboarding_name_placeholder: "ej., Echo, Luna, Amigo...",
    onboarding_gender_label: "Preferencia de Género",
    onboarding_gender_male: "Masculino",
    onboarding_gender_female: "Femenino",
    onboarding_gender_neutral: "Neutro",
    onboarding_mbti_title: "Elige Tipo de Personalidad",
    onboarding_mbti_description: "MBTI afecta el estilo de conversación",
    onboarding_proactivity_label: "Nivel de Proactividad",
    onboarding_proactivity_passive: "🐢 Oyente pasivo",
    onboarding_proactivity_active: "🐕 Cuidado activo",
    onboarding_appearance_title: "Diseña tu Mascota",
    onboarding_appearance_description: "Describe tu aspecto deseado, la IA generará un avatar personalizado",
    onboarding_appearance_label: "Descripción de Apariencia",
    onboarding_appearance_placeholder: "ej., Un zorro blanco esponjoso con orejas rosadas y brillantes ojos azules...",
    onboarding_generate_avatar: "Generar Avatar",
    onboarding_generating: "Generando...",
    onboarding_regenerate: "Regenerar",
    onboarding_profile_title: "Cuéntanos Sobre Ti",
    onboarding_profile_description: "Ayuda a la IA a entenderte mejor",
    onboarding_displayname_label: "Tu Nombre",
    onboarding_displayname_placeholder: "¿Cómo debería llamarte la IA?",
    onboarding_interests_label: "Intereses",
    onboarding_interests_placeholder: "Separados por comas, ej., Música, Viajes, Programación",
    onboarding_complete: "Comenzar a chatear con",
    onboarding_creating: "Creando...",
    
    // Chat
    chat_input_placeholder: "Escribe un mensaje...",
    chat_voice_hint: "reconocimiento de voz • Enter para enviar • Shift+Enter nueva línea",
    chat_new_conversation: "Nuevo Chat",
    chat_today: "Hoy",
    chat_yesterday: "Ayer",
    chat_this_week: "Esta Semana",
    chat_older: "Anterior",
    chat_welcome_message: "¿De qué te gustaría hablar? Recordaré nuestras conversaciones.",
    chat_history: "Historial de Chat",
    chat_conversations: "conversaciones",
    chat_no_conversations: "Aún no hay conversaciones",
    chat_say_something: "Dile algo a {}...",
    
    // Navigation
    nav_memory_graph: "Grafo de Memoria",
    nav_settings: "Configuración",
    nav_logout: "Cerrar Sesión",
    
    // Chat actions
    chat_rename: "Renombrar",
    chat_pin: "Fijar",
    chat_unpin: "Desfijar",
    chat_delete: "Eliminar",
    chat_rename_success: "Conversación renombrada",
    chat_rename_error: "Error al renombrar conversación",
    chat_pin_success: "Conversación fijada",
    chat_unpin_success: "Conversación desfijada",
    chat_pin_error: "Error al fijar conversación",
    
    // Errors
    error_create_conversation: "Error al crear conversación",
    error_delete_conversation: "Error al eliminar conversación",
    success_delete_conversation: "Conversación eliminada",
    
    settings_title: "Configuración",
    settings_description: "Gestiona tu perfil y compañero IA",
    settings_interests_tab: "Intereses",
    settings_personality_tab: "Personalidad",
    settings_appearance_tab: "Apariencia",
    settings_language_tab: "Idioma",
    settings_interests_title: "Tus Intereses",
    settings_interests_description: "Cuéntale a la IA tus intereses para conversaciones personalizadas",
    settings_interests_label: "Tus Intereses",
    settings_interests_placeholder: "Separados por comas, ej., Pokemon, Vino, Música, Programación",
    settings_interests_hint: "ej., estrategias de Pokemon, sabores de vino, teoría musical...",
    settings_save_interests: "Guardar Intereses",
    settings_personality_title: " Personalidad (MBTI)",
    settings_personality_description: "El tipo MBTI afecta el estilo de conversación del compañero IA",
    settings_save_personality: "Guardar Personalidad",
    settings_appearance_title: " Apariencia",
    settings_appearance_description: "Describe tu nuevo aspecto deseado, la IA generará un avatar personalizado",
    settings_appearance_label: "Nueva Descripción",
    settings_preview_avatar: "Vista Previa",
    settings_save_appearance: "Guardar Apariencia",
    settings_language_title: "Idioma de Interfaz",
    settings_language_description: "Elige tu idioma preferido para la interfaz de la aplicación",
    
    // Memory Graph
    memories_title: "Grafo de Memoria",
    memories_search_placeholder: "Buscar memorias...",
    memories_empty: "Sin memorias aún",
    memories_count: "memorias",
    memories_node_types: "Tipos de Nodo",
    memories_type_person: "Persona",
    memories_type_place: "Lugar",
    memories_type_event: "Evento",
    memories_type_preference: "Preferencia",
    memories_type_fact: "Hecho",
    memories_type_temporal: "Temporal",
    memories_click_node: "Haz clic en un nodo para ver detalles",
    memories_radius_share: "Compartir por Radio",
    memories_radius_share_desc: "Selecciona nodo central y establece rango de compartir",
    memories_select_center: "Por favor selecciona un nodo como centro de compartir",
    memories_share_center: "Establecer como Centro",
    memories_share_radius: "Radio de Compartir",
    memories_share_layers: "capas",
    memories_export_snapshot: "Exportar Instantánea de Memoria",
    memories_all_memories: "Todas las Memorias",
    memories_mention_count: "Menciones",
    memories_set_as_center: "Establecer como Centro",
    memories_clear: "Limpiar",
    memories_center: "Centro",
    memories_no_data: "Aún no hay datos de memoria",
    memories_start_chatting: "Empieza a chatear con el compañero IA para crear memorias",
    memories_interest_prefix: "El usuario está interesado en",
    
    // Toast messages
    toast_success: "¡Éxito!",
    toast_error: "Error",
    toast_avatar_generated: "¡Nuevo avatar generado! 🎨",
    toast_avatar_error: "Generación fallida, intenta de nuevo",
    toast_interests_updated: "¡Intereses actualizados!",
    toast_personality_updated: "¡Personalidad actualizada!",
    toast_appearance_updated: "¡Apariencia actualizada!",
    toast_language_updated: "¡Idioma actualizado!",
    toast_save_error: "Error al guardar",
    
    // Voice input toasts
    voice_input_start: "Iniciando entrada de voz...",
    voice_input_start_desc: "Por favor hable",
    voice_input_mic_denied: "Permiso de micrófono denegado",
    voice_input_mic_denied_desc: "Por favor permite el acceso al micrófono en la configuración de tu navegador",
    voice_input_speech_error: "Error de reconocimiento de voz",
    voice_input_browser_unsupported: "Tu navegador no soporta entrada de voz",
    voice_input_browser_unsupported_desc: "Por favor usa Chrome o Edge",
    voice_input_mic_error: "No se puede acceder al micrófono",
    voice_input_mic_error_desc: "Por favor confirma que el permiso del micrófono está habilitado",
    
    // Live Voice
    live_voice_title: "Llamada de Voz en Tiempo Real",
    live_voice_description: "Conversación en tiempo real de baja latencia con",
    live_voice_connecting: "Conectando...",
    live_voice_connected: "Conectado",
    live_voice_listening: "Escuchando...",
    live_voice_thinking: "Pensando...",
    live_voice_speaking: "está hablando",
    live_voice_error: "Error de Conexión",
    live_voice_disconnected: "No Conectado",
    live_voice_mic_granted: "Permiso de micrófono concedido",
    live_voice_tap_again: "Toca de nuevo para iniciar la llamada de voz",
    live_voice_interrupt: "Interrumpir",
    live_voice_low_latency: "Baja Latencia",
    live_voice_native_audio: "Procesamiento de Audio Nativo",
    live_voice_interruptible: "Interrumpible",
    live_voice_natural_conversation: "Conversación Natural",
    live_voice_thinking_mode: "Modo Pensamiento",
    live_voice_deep_response: "Respuestas Profundas",
    live_voice_show_transcript: "Mostrar Transcripción",
    live_voice_hide_transcript: "Ocultar Transcripción",
    live_voice_you_said: "Dijiste:",
    live_voice_disclaimer: "Haz clic para iniciar conversación de voz en tiempo real. Requiere permiso de micrófono. Las conversaciones se guardarán como recuerdos.",
    live_voice_connection_error: "Error de conexión, por favor intenta de nuevo",
    live_voice_mic_denied: "Permiso de micrófono denegado",
    live_voice_mic_denied_desc: "Por favor permite el acceso al micrófono en la configuración de tu navegador",
  },
  
  fr: {
    // Common
    loading: "Chargement...",
    save: "Enregistrer",
    cancel: "Annuler",
    next: "Suivant",
    previous: "Précédent",
    back: "Retour",
    confirm: "Confirmer",
    
    // Auth
    auth_title: "Bienvenue",
    auth_description: "Connectez-vous pour continuer",
    auth_login: "Se Connecter",
    auth_signup: "S'inscrire",
    auth_email: "Email",
    auth_password: "Mot de passe",
    auth_logging_in: "Connexion...",
    auth_signing_up: "Inscription...",
    
    // Onboarding
    onboarding_title: "Configurez votre Compagnon IA",
    onboarding_step: "Étape",
    onboarding_language_title: "Choisissez Votre Langue",
    onboarding_language_description: "Sélectionnez votre langue d'interface préférée",
    onboarding_name_title: "Nommez votre Compagnon IA",
    onboarding_name_description: "Donnez-lui un nom unique",
    onboarding_name_label: "Nom",
    onboarding_name_placeholder: "ex., Echo, Luna, Ami...",
    onboarding_gender_label: "Préférence de Genre",
    onboarding_gender_male: "Masculin",
    onboarding_gender_female: "Féminin",
    onboarding_gender_neutral: "Neutre",
    onboarding_mbti_title: "Choisissez le Type de Personnalité",
    onboarding_mbti_description: "Le MBTI affecte le style de conversation",
    onboarding_proactivity_label: "Niveau de Proactivité",
    onboarding_proactivity_passive: "🐢 Écoute passive",
    onboarding_proactivity_active: "🐕 Soin actif",
    onboarding_appearance_title: "Concevez votre Animal",
    onboarding_appearance_description: "Décrivez l'apparence souhaitée, l'IA générera un avatar personnalisé",
    onboarding_appearance_label: "Description de l'Apparence",
    onboarding_appearance_placeholder: "ex., Un renard blanc duveteux avec des oreilles roses et des yeux bleus brillants...",
    onboarding_generate_avatar: "Générer l'Avatar",
    onboarding_generating: "Génération...",
    onboarding_regenerate: "Régénérer",
    onboarding_profile_title: "Parlez-nous de Vous",
    onboarding_profile_description: "Aidez l'IA à mieux vous comprendre",
    onboarding_displayname_label: "Votre Nom",
    onboarding_displayname_placeholder: "Comment l'IA doit vous appeler?",
    onboarding_interests_label: "Centres d'Intérêt",
    onboarding_interests_placeholder: "Séparés par virgules, ex., Musique, Voyages, Programmation",
    onboarding_complete: "Commencer à discuter avec",
    onboarding_creating: "Création...",
    
    // Chat
    chat_input_placeholder: "Tapez un message...",
    chat_voice_hint: "reconnaissance vocale • Entrée pour envoyer • Maj+Entrée nouvelle ligne",
    chat_new_conversation: "Nouveau Chat",
    chat_today: "Aujourd'hui",
    chat_yesterday: "Hier",
    chat_this_week: "Cette Semaine",
    chat_older: "Plus Ancien",
    chat_welcome_message: "De quoi aimeriez-vous discuter? Je me souviendrai de nos conversations.",
    chat_history: "Historique du Chat",
    chat_conversations: "conversations",
    chat_no_conversations: "Pas encore de conversations",
    chat_say_something: "Dites quelque chose à {}...",
    
    // Navigation
    nav_memory_graph: "Graphe de Mémoire",
    nav_settings: "Paramètres",
    nav_logout: "Déconnexion",
    
    // Chat actions
    chat_rename: "Renommer",
    chat_pin: "Épingler",
    chat_unpin: "Désépingler",
    chat_delete: "Supprimer",
    chat_rename_success: "Conversation renommée",
    chat_rename_error: "Échec du renommage",
    chat_pin_success: "Conversation épinglée",
    chat_unpin_success: "Conversation désépinglée",
    chat_pin_error: "Échec de l'épinglage",
    
    // Errors
    error_create_conversation: "Échec de création de conversation",
    error_delete_conversation: "Échec de suppression de conversation",
    success_delete_conversation: "Conversation supprimée",
    
    settings_title: "Paramètres",
    settings_description: "Gérez votre profil et compagnon IA",
    settings_interests_tab: "Intérêts",
    settings_personality_tab: "Personnalité",
    settings_appearance_tab: "Apparence",
    settings_language_tab: "Langue",
    settings_interests_title: "Vos Intérêts",
    settings_interests_description: "Partagez vos intérêts avec l'IA pour des conversations personnalisées",
    settings_interests_label: "Vos Intérêts",
    settings_interests_placeholder: "Séparés par virgules, ex., Pokemon, Vin, Musique, Programmation",
    settings_interests_hint: "ex., stratégies Pokemon, saveurs de vin, théorie musicale...",
    settings_save_interests: "Enregistrer les Intérêts",
    settings_personality_title: " Personnalité (MBTI)",
    settings_personality_description: "Le type MBTI affecte le style de conversation du compagnon IA",
    settings_save_personality: "Enregistrer la Personnalité",
    settings_appearance_title: " Apparence",
    settings_appearance_description: "Décrivez votre nouvelle apparence souhaitée, l'IA générera un avatar personnalisé",
    settings_appearance_label: "Nouvelle Description",
    settings_preview_avatar: "Aperçu",
    settings_save_appearance: "Enregistrer l'Apparence",
    settings_language_title: "Langue de l'Interface",
    settings_language_description: "Choisissez votre langue préférée pour l'interface de l'application",
    
    // Memory Graph
    memories_title: "Graphe de Mémoire",
    memories_search_placeholder: "Rechercher des souvenirs...",
    memories_empty: "Pas encore de souvenirs",
    memories_count: "souvenirs",
    memories_node_types: "Types de Nœud",
    memories_type_person: "Personne",
    memories_type_place: "Lieu",
    memories_type_event: "Événement",
    memories_type_preference: "Préférence",
    memories_type_fact: "Fait",
    memories_type_temporal: "Temporel",
    memories_click_node: "Cliquez sur un nœud pour voir les détails",
    memories_radius_share: "Partage par Rayon",
    memories_radius_share_desc: "Sélectionnez le nœud central et définissez la plage de partage",
    memories_select_center: "Veuillez sélectionner un nœud comme centre de partage",
    memories_share_center: "Définir comme Centre",
    memories_share_radius: "Rayon de Partage",
    memories_share_layers: "couches",
    memories_export_snapshot: "Exporter l'Instantané de Mémoire",
    memories_all_memories: "Tous les Souvenirs",
    memories_mention_count: "Mentions",
    memories_set_as_center: "Définir comme Centre",
    memories_clear: "Effacer",
    memories_center: "Centre",
    memories_no_data: "Pas encore de données de mémoire",
    memories_start_chatting: "Commencez à discuter avec le compagnon IA pour créer des souvenirs",
    memories_interest_prefix: "L'utilisateur s'intéresse à",
    
    // Toast messages
    toast_success: "Succès!",
    toast_error: "Erreur",
    toast_avatar_generated: "Nouvel avatar généré! 🎨",
    toast_avatar_error: "Échec de génération, réessayez",
    toast_interests_updated: "Intérêts mis à jour!",
    toast_personality_updated: "Personnalité mise à jour!",
    toast_appearance_updated: "Apparence mise à jour!",
    toast_language_updated: "Langue mise à jour!",
    toast_save_error: "Échec de l'enregistrement",
    
    // Voice input toasts
    voice_input_start: "Démarrage de la saisie vocale...",
    voice_input_start_desc: "Veuillez parler",
    voice_input_mic_denied: "Permission du microphone refusée",
    voice_input_mic_denied_desc: "Veuillez autoriser l'accès au microphone dans les paramètres de votre navigateur",
    voice_input_speech_error: "Erreur de reconnaissance vocale",
    voice_input_browser_unsupported: "Votre navigateur ne prend pas en charge la saisie vocale",
    voice_input_browser_unsupported_desc: "Veuillez utiliser Chrome ou Edge",
    voice_input_mic_error: "Impossible d'accéder au microphone",
    voice_input_mic_error_desc: "Veuillez confirmer que la permission du microphone est activée",
    
    // Live Voice
    live_voice_title: "Appel Vocal en Temps Réel",
    live_voice_description: "Conversation en temps réel à faible latence avec",
    live_voice_connecting: "Connexion...",
    live_voice_connected: "Connecté",
    live_voice_listening: "Écoute...",
    live_voice_thinking: "Réflexion...",
    live_voice_speaking: "parle",
    live_voice_error: "Erreur de Connexion",
    live_voice_disconnected: "Non Connecté",
    live_voice_mic_granted: "Permission du microphone accordée",
    live_voice_tap_again: "Appuyez à nouveau pour démarrer l'appel vocal",
    live_voice_interrupt: "Interrompre",
    live_voice_low_latency: "Faible Latence",
    live_voice_native_audio: "Traitement Audio Natif",
    live_voice_interruptible: "Interruptible",
    live_voice_natural_conversation: "Conversation Naturelle",
    live_voice_thinking_mode: "Mode Réflexion",
    live_voice_deep_response: "Réponses Approfondies",
    live_voice_show_transcript: "Afficher la Transcription",
    live_voice_hide_transcript: "Masquer la Transcription",
    live_voice_you_said: "Vous avez dit:",
    live_voice_disclaimer: "Cliquez pour démarrer une conversation vocale en temps réel. Nécessite la permission du microphone. Les conversations seront sauvegardées en tant que souvenirs.",
    live_voice_connection_error: "Erreur de connexion, veuillez réessayer",
    live_voice_mic_denied: "Permission du microphone refusée",
    live_voice_mic_denied_desc: "Veuillez autoriser l'accès au microphone dans les paramètres de votre navigateur",
  },
  
  ar: {
    // Common
    loading: "جار التحميل...",
    save: "حفظ",
    cancel: "إلغاء",
    next: "التالي",
    previous: "السابق",
    back: "رجوع",
    confirm: "تأكيد",
    
    // Auth
    auth_title: "مرحباً",
    auth_description: "سجل الدخول للمتابعة",
    auth_login: "تسجيل الدخول",
    auth_signup: "إنشاء حساب",
    auth_email: "البريد الإلكتروني",
    auth_password: "كلمة المرور",
    auth_logging_in: "جار تسجيل الدخول...",
    auth_signing_up: "جار إنشاء الحساب...",
    
    // Onboarding
    onboarding_title: "إعداد رفيقك الذكي",
    onboarding_step: "الخطوة",
    onboarding_language_title: "اختر لغتك",
    onboarding_language_description: "اختر لغة الواجهة المفضلة لديك",
    onboarding_name_title: "سمِّ رفيقك الذكي",
    onboarding_name_description: "أعطه اسماً مميزاً",
    onboarding_name_label: "الاسم",
    onboarding_name_placeholder: "مثال: صديق، مساعد، إيكو...",
    onboarding_gender_label: "تفضيل الجنس",
    onboarding_gender_male: "ذكوري",
    onboarding_gender_female: "أنثوي",
    onboarding_gender_neutral: "محايد",
    onboarding_mbti_title: "اختر نوع الشخصية",
    onboarding_mbti_description: "MBTI يؤثر على أسلوب المحادثة",
    onboarding_proactivity_label: "مستوى المبادرة",
    onboarding_proactivity_passive: "🐢 مستمع سلبي",
    onboarding_proactivity_active: "🐕 اهتمام نشط",
    onboarding_appearance_title: "صمم حيوانك الأليف",
    onboarding_appearance_description: "صف المظهر المطلوب، وسيقوم الذكاء الاصطناعي بإنشاء صورة مخصصة",
    onboarding_appearance_label: "وصف المظهر",
    onboarding_appearance_placeholder: "مثال: ثعلب أبيض ناعم بأذنين وردية وعيون زرقاء لامعة...",
    onboarding_generate_avatar: "إنشاء الصورة",
    onboarding_generating: "جار الإنشاء...",
    onboarding_regenerate: "إعادة الإنشاء",
    onboarding_profile_title: "أخبرنا عن نفسك",
    onboarding_profile_description: "ساعد الذكاء الاصطناعي على فهمك بشكل أفضل",
    onboarding_displayname_label: "اسمك",
    onboarding_displayname_placeholder: "كيف يناديك الذكاء الاصطناعي؟",
    onboarding_interests_label: "الاهتمامات",
    onboarding_interests_placeholder: "مفصولة بفواصل، مثال: موسيقى، سفر، برمجة",
    onboarding_complete: "ابدأ المحادثة مع",
    onboarding_creating: "جار الإنشاء...",
    
    // Chat
    chat_input_placeholder: "اكتب رسالة...",
    chat_voice_hint: "التعرف على الصوت • Enter للإرسال • Shift+Enter سطر جديد",
    chat_new_conversation: "محادثة جديدة",
    chat_today: "اليوم",
    chat_yesterday: "أمس",
    chat_this_week: "هذا الأسبوع",
    chat_older: "أقدم",
    chat_welcome_message: "ما الذي تريد التحدث عنه؟ سأتذكر محادثاتنا.",
    chat_history: "سجل المحادثات",
    chat_conversations: "محادثات",
    chat_no_conversations: "لا توجد محادثات بعد",
    chat_say_something: "قل شيئاً لـ {}...",
    
    // Navigation
    nav_memory_graph: "رسم الذاكرة",
    nav_settings: "الإعدادات",
    nav_logout: "تسجيل الخروج",
    
    // Chat actions
    chat_rename: "إعادة تسمية",
    chat_pin: "تثبيت",
    chat_unpin: "إلغاء التثبيت",
    chat_delete: "حذف",
    chat_rename_success: "تمت إعادة تسمية المحادثة",
    chat_rename_error: "فشل إعادة تسمية المحادثة",
    chat_pin_success: "تم تثبيت المحادثة",
    chat_unpin_success: "تم إلغاء تثبيت المحادثة",
    chat_pin_error: "فشل تثبيت المحادثة",
    
    // Errors
    error_create_conversation: "فشل إنشاء المحادثة",
    error_delete_conversation: "فشل حذف المحادثة",
    success_delete_conversation: "تم حذف المحادثة",
    
    settings_title: "الإعدادات",
    settings_description: "إدارة ملفك الشخصي ورفيقك الذكي",
    settings_interests_tab: "الاهتمامات",
    settings_personality_tab: "الشخصية",
    settings_appearance_tab: "المظهر",
    settings_language_tab: "اللغة",
    settings_interests_title: "اهتماماتك",
    settings_interests_description: "أخبر الذكاء الاصطناعي عن اهتماماتك لمحادثات مخصصة",
    settings_interests_label: "اهتماماتك",
    settings_interests_placeholder: "مفصولة بفواصل، مثال: بوكيمون، نبيذ، موسيقى، برمجة",
    settings_interests_hint: "مثال: استراتيجيات بوكيمون، نكهات النبيذ، نظرية الموسيقى...",
    settings_save_interests: "حفظ الاهتمامات",
    settings_personality_title: " الشخصية (MBTI)",
    settings_personality_description: "نوع MBTI يؤثر على أسلوب محادثة الرفيق الذكي",
    settings_save_personality: "حفظ الشخصية",
    settings_appearance_title: " المظهر",
    settings_appearance_description: "صف مظهرك الجديد المطلوب، وسيقوم الذكاء الاصطناعي بإنشاء صورة مخصصة",
    settings_appearance_label: "وصف المظهر الجديد",
    settings_preview_avatar: "معاينة",
    settings_save_appearance: "حفظ المظهر",
    settings_language_title: "لغة الواجهة",
    settings_language_description: "اختر لغتك المفضلة لواجهة التطبيق",
    
    // Memory Graph
    memories_title: "رسم الذاكرة",
    memories_search_placeholder: "البحث في الذكريات...",
    memories_empty: "لا توجد ذكريات بعد",
    memories_count: "ذكريات",
    memories_node_types: "أنواع العقد",
    memories_type_person: "شخص",
    memories_type_place: "مكان",
    memories_type_event: "حدث",
    memories_type_preference: "تفضيل",
    memories_type_fact: "حقيقة",
    memories_type_temporal: "زمني",
    memories_click_node: "انقر على عقدة لعرض التفاصيل",
    memories_radius_share: "مشاركة بنصف القطر",
    memories_radius_share_desc: "حدد العقدة المركزية وحدد نطاق المشاركة",
    memories_select_center: "يرجى اختيار عقدة كمركز للمشاركة",
    memories_share_center: "تعيين كمركز للمشاركة",
    memories_share_radius: "نصف قطر المشاركة",
    memories_share_layers: "طبقات",
    memories_export_snapshot: "تصدير لقطة الذاكرة",
    memories_all_memories: "جميع الذكريات",
    memories_mention_count: "الإشارات",
    memories_set_as_center: "تعيين كمركز",
    memories_clear: "مسح",
    memories_center: "المركز",
    memories_no_data: "لا توجد بيانات ذاكرة بعد",
    memories_start_chatting: "ابدأ الدردشة مع الرفيق الذكي لإنشاء ذكريات",
    memories_interest_prefix: "المستخدم مهتم بـ",
    
    // Toast messages
    toast_success: "نجاح!",
    toast_error: "خطأ",
    toast_avatar_generated: "تم إنشاء صورة جديدة! 🎨",
    toast_avatar_error: "فشل الإنشاء، حاول مرة أخرى",
    toast_interests_updated: "تم تحديث الاهتمامات!",
    toast_personality_updated: "تم تحديث الشخصية!",
    toast_appearance_updated: "تم تحديث المظهر!",
    toast_language_updated: "تم تحديث اللغة!",
    toast_save_error: "فشل الحفظ",
    
    // Voice input toasts
    voice_input_start: "بدء الإدخال الصوتي...",
    voice_input_start_desc: "تحدث من فضلك",
    voice_input_mic_denied: "تم رفض إذن الميكروفون",
    voice_input_mic_denied_desc: "يرجى السماح بالوصول إلى الميكروفون في إعدادات المتصفح",
    voice_input_speech_error: "خطأ في التعرف على الصوت",
    voice_input_browser_unsupported: "متصفحك لا يدعم الإدخال الصوتي",
    voice_input_browser_unsupported_desc: "يرجى استخدام Chrome أو Edge",
    voice_input_mic_error: "لا يمكن الوصول إلى الميكروفون",
    voice_input_mic_error_desc: "يرجى التأكد من تفعيل إذن الميكروفون",
    
    // Live Voice
    live_voice_title: "مكالمة صوتية في الوقت الفعلي",
    live_voice_description: "محادثة في الوقت الفعلي مع تأخير منخفض مع",
    live_voice_connecting: "جار الاتصال...",
    live_voice_connected: "متصل",
    live_voice_listening: "يستمع...",
    live_voice_thinking: "يفكر...",
    live_voice_speaking: "يتحدث",
    live_voice_error: "خطأ في الاتصال",
    live_voice_disconnected: "غير متصل",
    live_voice_mic_granted: "تم منح إذن الميكروفون",
    live_voice_tap_again: "انقر مرة أخرى لبدء المكالمة الصوتية",
    live_voice_interrupt: "مقاطعة",
    live_voice_low_latency: "تأخير منخفض",
    live_voice_native_audio: "معالجة صوت أصلية",
    live_voice_interruptible: "قابل للمقاطعة",
    live_voice_natural_conversation: "محادثة طبيعية",
    live_voice_thinking_mode: "وضع التفكير",
    live_voice_deep_response: "ردود عميقة",
    live_voice_show_transcript: "إظهار النص",
    live_voice_hide_transcript: "إخفاء النص",
    live_voice_you_said: "قلت:",
    live_voice_disclaimer: "انقر لبدء محادثة صوتية في الوقت الفعلي. يتطلب إذن الميكروفون. سيتم حفظ المحادثات كذكريات.",
    live_voice_connection_error: "خطأ في الاتصال، يرجى المحاولة مرة أخرى",
    live_voice_mic_denied: "تم رفض إذن الميكروفون",
    live_voice_mic_denied_desc: "يرجى السماح بالوصول إلى الميكروفون في إعدادات المتصفح",
  },
  
  bn: {
    // Common
    loading: "লোড হচ্ছে...",
    save: "সংরক্ষণ",
    cancel: "বাতিল",
    next: "পরবর্তী",
    previous: "পূর্ববর্তী",
    back: "ফিরে যান",
    confirm: "নিশ্চিত",
    
    // Auth
    auth_title: "স্বাগতম",
    auth_description: "চালিয়ে যেতে সাইন ইন করুন",
    auth_login: "সাইন ইন",
    auth_signup: "সাইন আপ",
    auth_email: "ইমেইল",
    auth_password: "পাসওয়ার্ড",
    auth_logging_in: "সাইন ইন হচ্ছে...",
    auth_signing_up: "সাইন আপ হচ্ছে...",
    
    // Onboarding
    onboarding_title: "আপনার AI সঙ্গী সেট আপ করুন",
    onboarding_step: "ধাপ",
    onboarding_language_title: "আপনার ভাষা বেছে নিন",
    onboarding_language_description: "আপনার পছন্দের ইন্টারফেস ভাষা নির্বাচন করুন",
    onboarding_name_title: "আপনার AI সঙ্গীর নাম দিন",
    onboarding_name_description: "এটিকে একটি অনন্য নাম দিন",
    onboarding_name_label: "নাম",
    onboarding_name_placeholder: "যেমন: বন্ধু, সাথী, একো...",
    onboarding_gender_label: "লিঙ্গ পছন্দ",
    onboarding_gender_male: "পুরুষ",
    onboarding_gender_female: "মহিলা",
    onboarding_gender_neutral: "নিরপেক্ষ",
    onboarding_mbti_title: "ব্যক্তিত্বের ধরন বেছে নিন",
    onboarding_mbti_description: "MBTI কথোপকথনের শৈলী প্রভাবিত করে",
    onboarding_proactivity_label: "সক্রিয়তার মাত্রা",
    onboarding_proactivity_passive: "🐢 নিষ্ক্রিয় শ্রোতা",
    onboarding_proactivity_active: "🐕 সক্রিয় যত্ন",
    onboarding_appearance_title: "আপনার পোষা সঙ্গী ডিজাইন করুন",
    onboarding_appearance_description: "আপনার কাঙ্ক্ষিত চেহারা বর্ণনা করুন, AI একটি কাস্টম অবতার তৈরি করবে",
    onboarding_appearance_label: "চেহারার বর্ণনা",
    onboarding_appearance_placeholder: "যেমন: একটি তুলতুলে সাদা শিয়াল যার গোলাপী কান এবং উজ্জ্বল নীল চোখ...",
    onboarding_generate_avatar: "পোষা অবতার তৈরি করুন",
    onboarding_generating: "তৈরি হচ্ছে...",
    onboarding_regenerate: "পুনরায় তৈরি",
    onboarding_profile_title: "আপনার সম্পর্কে বলুন",
    onboarding_profile_description: "AI কে আপনাকে ভালোভাবে বুঝতে সাহায্য করুন",
    onboarding_displayname_label: "আপনার নাম",
    onboarding_displayname_placeholder: "AI আপনাকে কী বলবে?",
    onboarding_interests_label: "আগ্রহ",
    onboarding_interests_placeholder: "কমা দিয়ে আলাদা, যেমন: সংগীত, ভ্রমণ, প্রোগ্রামিং",
    onboarding_complete: "এর সাথে চ্যাট শুরু করুন",
    onboarding_creating: "তৈরি হচ্ছে...",
    
    // Chat
    chat_input_placeholder: "একটি বার্তা লিখুন...",
    chat_voice_hint: "ভয়েস রিকগনিশন • Enter পাঠাতে • Shift+Enter নতুন লাইন",
    chat_new_conversation: "নতুন চ্যাট",
    chat_today: "আজ",
    chat_yesterday: "গতকাল",
    chat_this_week: "এই সপ্তাহ",
    chat_older: "পুরনো",
    chat_welcome_message: "আপনি কী নিয়ে কথা বলতে চান? আমি আমাদের কথোপকথন মনে রাখব।",
    chat_history: "চ্যাট ইতিহাস",
    chat_conversations: "কথোপকথন",
    chat_no_conversations: "এখনো কোনো কথোপকথন নেই",
    chat_say_something: "{} কে কিছু বলুন...",
    
    // Navigation
    nav_memory_graph: "মেমরি গ্রাফ",
    nav_settings: "সেটিংস",
    nav_logout: "লগ আউট",
    
    // Chat actions
    chat_rename: "নাম পরিবর্তন",
    chat_pin: "পিন করুন",
    chat_unpin: "আনপিন করুন",
    chat_delete: "মুছুন",
    chat_rename_success: "কথোপকথনের নাম পরিবর্তন হয়েছে",
    chat_rename_error: "কথোপকথনের নাম পরিবর্তন করতে ব্যর্থ",
    chat_pin_success: "কথোপকথন পিন করা হয়েছে",
    chat_unpin_success: "কথোপকথন আনপিন করা হয়েছে",
    chat_pin_error: "কথোপকথন পিন করতে ব্যর্থ",
    
    // Errors
    error_create_conversation: "কথোপকথন তৈরি করতে ব্যর্থ",
    error_delete_conversation: "কথোপকথন মুছতে ব্যর্থ",
    success_delete_conversation: "কথোপকথন মুছে ফেলা হয়েছে",
    
    settings_title: "সেটিংস",
    settings_description: "আপনার প্রোফাইল এবং AI সঙ্গী পরিচালনা করুন",
    settings_interests_tab: "আগ্রহ",
    settings_personality_tab: "ব্যক্তিত্ব",
    settings_appearance_tab: "চেহারা",
    settings_language_tab: "ভাষা",
    settings_interests_title: "আপনার আগ্রহ",
    settings_interests_description: "ব্যক্তিগত কথোপকথনের জন্য AI কে আপনার আগ্রহ সম্পর্কে বলুন",
    settings_interests_label: "আপনার আগ্রহ",
    settings_interests_placeholder: "কমা দিয়ে আলাদা, যেমন: পোকেমন, ওয়াইন, সংগীত, প্রোগ্রামিং",
    settings_interests_hint: "যেমন: পোকেমন কৌশল, ওয়াইন স্বাদ, সংগীত তত্ত্ব...",
    settings_save_interests: "আগ্রহ সংরক্ষণ",
    settings_personality_title: " ব্যক্তিত্ব (MBTI)",
    settings_personality_description: "MBTI ধরন AI সঙ্গীর কথোপকথনের শৈলী প্রভাবিত করে",
    settings_save_personality: "ব্যক্তিত্ব সংরক্ষণ",
    settings_appearance_title: " চেহারা",
    settings_appearance_description: "আপনার কাঙ্ক্ষিত নতুন চেহারা বর্ণনা করুন, AI একটি কাস্টম অবতার তৈরি করবে",
    settings_appearance_label: "নতুন চেহারার বর্ণনা",
    settings_preview_avatar: "প্রিভিউ",
    settings_save_appearance: "চেহারা সংরক্ষণ",
    settings_language_title: "ইন্টারফেস ভাষা",
    settings_language_description: "অ্যাপ ইন্টারফেসের জন্য আপনার পছন্দের ভাষা বেছে নিন",
    
    // Memory Graph
    memories_title: "মেমরি গ্রাফ",
    memories_search_placeholder: "স্মৃতি খুঁজুন...",
    memories_empty: "এখনো কোনো স্মৃতি নেই",
    memories_count: "স্মৃতি",
    memories_node_types: "নোড প্রকার",
    memories_type_person: "ব্যক্তি",
    memories_type_place: "স্থান",
    memories_type_event: "ঘটনা",
    memories_type_preference: "পছন্দ",
    memories_type_fact: "তথ্য",
    memories_type_temporal: "সাময়িক",
    memories_click_node: "বিস্তারিত দেখতে নোডে ক্লিক করুন",
    memories_radius_share: "ব্যাসার্ধ শেয়ার",
    memories_radius_share_desc: "কেন্দ্র নোড নির্বাচন করুন এবং শেয়ার পরিসীমা সেট করুন",
    memories_select_center: "শেয়ার কেন্দ্র হিসাবে একটি নোড নির্বাচন করুন",
    memories_share_center: "শেয়ার কেন্দ্র হিসাবে সেট করুন",
    memories_share_radius: "শেয়ার ব্যাসার্ধ",
    memories_share_layers: "স্তর",
    memories_export_snapshot: "মেমরি স্ন্যাপশট এক্সপোর্ট করুন",
    memories_all_memories: "সব স্মৃতি",
    memories_mention_count: "উল্লেখ",
    memories_set_as_center: "কেন্দ্র হিসাবে সেট করুন",
    memories_clear: "মুছুন",
    memories_center: "কেন্দ্র",
    memories_no_data: "এখনো কোনো মেমরি ডেটা নেই",
    memories_start_chatting: "স্মৃতি তৈরি করতে AI সঙ্গীর সাথে চ্যাট শুরু করুন",
    memories_interest_prefix: "ব্যবহারকারী আগ্রহী",
    
    // Toast messages
    toast_success: "সফল!",
    toast_error: "ত্রুটি",
    toast_avatar_generated: "নতুন অবতার তৈরি হয়েছে! 🎨",
    toast_avatar_error: "তৈরি ব্যর্থ, আবার চেষ্টা করুন",
    toast_interests_updated: "আগ্রহ আপডেট হয়েছে!",
    toast_personality_updated: "ব্যক্তিত্ব আপডেট হয়েছে!",
    toast_appearance_updated: "চেহারা আপডেট হয়েছে!",
    toast_language_updated: "ভাষা আপডেট হয়েছে!",
    toast_save_error: "সংরক্ষণ ব্যর্থ",
    
    // Voice input toasts
    voice_input_start: "ভয়েস ইনপুট শুরু হচ্ছে...",
    voice_input_start_desc: "অনুগ্রহ করে বলুন",
    voice_input_mic_denied: "মাইক্রোফোন অনুমতি প্রত্যাখ্যান করা হয়েছে",
    voice_input_mic_denied_desc: "অনুগ্রহ করে আপনার ব্রাউজার সেটিংসে মাইক্রোফোন অ্যাক্সেসের অনুমতি দিন",
    voice_input_speech_error: "বাক্ স্বীকৃতি ত্রুটি",
    voice_input_browser_unsupported: "আপনার ব্রাউজার ভয়েস ইনপুট সমর্থন করে না",
    voice_input_browser_unsupported_desc: "অনুগ্রহ করে Chrome বা Edge ব্রাউজার ব্যবহার করুন",
    voice_input_mic_error: "মাইক্রোফোন অ্যাক্সেস করা যাচ্ছে না",
    voice_input_mic_error_desc: "অনুগ্রহ করে নিশ্চিত করুন যে মাইক্রোফোন অনুমতি সক্রিয় আছে",
    
    // Live Voice
    live_voice_title: "রিয়েল-টাইম ভয়েস কল",
    live_voice_description: "এর সাথে কম বিলম্বের রিয়েল-টাইম কথোপকথন",
    live_voice_connecting: "সংযোগ হচ্ছে...",
    live_voice_connected: "সংযুক্ত",
    live_voice_listening: "শুনছে...",
    live_voice_thinking: "ভাবছে...",
    live_voice_speaking: "কথা বলছে",
    live_voice_error: "সংযোগ ত্রুটি",
    live_voice_disconnected: "সংযুক্ত নয়",
    live_voice_mic_granted: "মাইক্রোফোন অনুমতি দেওয়া হয়েছে",
    live_voice_tap_again: "ভয়েস কল শুরু করতে আবার ট্যাপ করুন",
    live_voice_interrupt: "বাধা দিন",
    live_voice_low_latency: "কম বিলম্ব",
    live_voice_native_audio: "নেটিভ অডিও প্রসেসিং",
    live_voice_interruptible: "বাধাযোগ্য",
    live_voice_natural_conversation: "স্বাভাবিক কথোপকথন",
    live_voice_thinking_mode: "চিন্তা মোড",
    live_voice_deep_response: "গভীর প্রতিক্রিয়া",
    live_voice_show_transcript: "ট্রান্সক্রিপ্ট দেখান",
    live_voice_hide_transcript: "ট্রান্সক্রিপ্ট লুকান",
    live_voice_you_said: "আপনি বলেছেন:",
    live_voice_disclaimer: "রিয়েল-টাইম ভয়েস কথোপকথন শুরু করতে ক্লিক করুন। মাইক্রোফোন অনুমতি প্রয়োজন। কথোপকথন স্মৃতি হিসাবে সংরক্ষিত হবে।",
    live_voice_connection_error: "সংযোগ ত্রুটি, অনুগ্রহ করে আবার চেষ্টা করুন",
    live_voice_mic_denied: "মাইক্রোফোন অনুমতি প্রত্যাখ্যান করা হয়েছে",
    live_voice_mic_denied_desc: "অনুগ্রহ করে আপনার ব্রাউজার সেটিংসে মাইক্রোফোন অ্যাক্সেসের অনুমতি দিন",
  },
  
  pt: {
    // Common
    loading: "Carregando...",
    save: "Salvar",
    cancel: "Cancelar",
    next: "Próximo",
    previous: "Anterior",
    back: "Voltar",
    confirm: "Confirmar",
    
    // Auth
    auth_title: "Bem-vindo",
    auth_description: "Entre para continuar",
    auth_login: "Entrar",
    auth_signup: "Cadastrar",
    auth_email: "Email",
    auth_password: "Senha",
    auth_logging_in: "Entrando...",
    auth_signing_up: "Cadastrando...",
    
    // Onboarding
    onboarding_title: "Configure seu Companheiro IA",
    onboarding_step: "Passo",
    onboarding_language_title: "Escolha seu Idioma",
    onboarding_language_description: "Selecione seu idioma de interface preferido",
    onboarding_name_title: "Nomeie seu Companheiro IA",
    onboarding_name_description: "Dê um nome único",
    onboarding_name_label: "Nome",
    onboarding_name_placeholder: "ex., Echo, Luna, Amigo...",
    onboarding_gender_label: "Preferência de Gênero",
    onboarding_gender_male: "Masculino",
    onboarding_gender_female: "Feminino",
    onboarding_gender_neutral: "Neutro",
    onboarding_mbti_title: "Escolha o Tipo de Personalidade",
    onboarding_mbti_description: "MBTI afeta o estilo de conversa",
    onboarding_proactivity_label: "Nível de Proatividade",
    onboarding_proactivity_passive: "🐢 Ouvinte passivo",
    onboarding_proactivity_active: "🐕 Cuidado ativo",
    onboarding_appearance_title: "Desenhe seu Pet",
    onboarding_appearance_description: "Descreva a aparência desejada, a IA gerará um avatar personalizado",
    onboarding_appearance_label: "Descrição da Aparência",
    onboarding_appearance_placeholder: "ex., Uma raposa branca fofa com orelhas rosas e olhos azuis brilhantes...",
    onboarding_generate_avatar: "Gerar Avatar",
    onboarding_generating: "Gerando...",
    onboarding_regenerate: "Regenerar",
    onboarding_profile_title: "Conte-nos Sobre Você",
    onboarding_profile_description: "Ajude a IA a entender você melhor",
    onboarding_displayname_label: "Seu Nome",
    onboarding_displayname_placeholder: "Como a IA deve chamar você?",
    onboarding_interests_label: "Interesses",
    onboarding_interests_placeholder: "Separados por vírgulas, ex., Música, Viagens, Programação",
    onboarding_complete: "Começar a conversar com",
    onboarding_creating: "Criando...",
    
    // Chat
    chat_input_placeholder: "Digite uma mensagem...",
    chat_voice_hint: "reconhecimento de voz • Enter para enviar • Shift+Enter nova linha",
    chat_new_conversation: "Novo Chat",
    chat_today: "Hoje",
    chat_yesterday: "Ontem",
    chat_this_week: "Esta Semana",
    chat_older: "Mais Antigo",
    chat_welcome_message: "Sobre o que você gostaria de conversar? Vou lembrar de nossas conversas.",
    chat_history: "Histórico de Chat",
    chat_conversations: "conversas",
    chat_no_conversations: "Nenhuma conversa ainda",
    chat_say_something: "Diga algo para {}...",
    
    // Navigation
    nav_memory_graph: "Grafo de Memória",
    nav_settings: "Configurações",
    nav_logout: "Sair",
    
    // Chat actions
    chat_rename: "Renomear",
    chat_pin: "Fixar",
    chat_unpin: "Desfixar",
    chat_delete: "Excluir",
    chat_rename_success: "Conversa renomeada",
    chat_rename_error: "Falha ao renomear conversa",
    chat_pin_success: "Conversa fixada",
    chat_unpin_success: "Conversa desfixada",
    chat_pin_error: "Falha ao fixar conversa",
    
    // Errors
    error_create_conversation: "Falha ao criar conversa",
    error_delete_conversation: "Falha ao excluir conversa",
    success_delete_conversation: "Conversa excluída",
    
    settings_title: "Configurações",
    settings_description: "Gerencie seu perfil e companheiro IA",
    settings_interests_tab: "Interesses",
    settings_personality_tab: "Personalidade",
    settings_appearance_tab: "Aparência",
    settings_language_tab: "Idioma",
    settings_interests_title: "Seus Interesses",
    settings_interests_description: "Conte à IA seus interesses para conversas personalizadas",
    settings_interests_label: "Seus Interesses",
    settings_interests_placeholder: "Separados por vírgulas, ex., Pokemon, Vinho, Música, Programação",
    settings_interests_hint: "ex., estratégias de Pokemon, sabores de vinho, teoria musical...",
    settings_save_interests: "Salvar Interesses",
    settings_personality_title: " Personalidade (MBTI)",
    settings_personality_description: "O tipo MBTI afeta o estilo de conversa do companheiro IA",
    settings_save_personality: "Salvar Personalidade",
    settings_appearance_title: " Aparência",
    settings_appearance_description: "Descreva sua nova aparência desejada, a IA gerará um avatar personalizado",
    settings_appearance_label: "Nova Descrição",
    settings_preview_avatar: "Visualizar",
    settings_save_appearance: "Salvar Aparência",
    settings_language_title: "Idioma da Interface",
    settings_language_description: "Escolha seu idioma preferido para a interface do aplicativo",
    
    // Memory Graph
    memories_title: "Grafo de Memória",
    memories_search_placeholder: "Buscar memórias...",
    memories_empty: "Nenhuma memória ainda",
    memories_count: "memórias",
    memories_node_types: "Tipos de Nó",
    memories_type_person: "Pessoa",
    memories_type_place: "Lugar",
    memories_type_event: "Evento",
    memories_type_preference: "Preferência",
    memories_type_fact: "Fato",
    memories_type_temporal: "Temporal",
    memories_click_node: "Clique em um nó para ver detalhes",
    memories_radius_share: "Compartilhamento por Raio",
    memories_radius_share_desc: "Selecione nó central e defina alcance de compartilhamento",
    memories_select_center: "Por favor selecione um nó como centro de compartilhamento",
    memories_share_center: "Definir como Centro",
    memories_share_radius: "Raio de Compartilhamento",
    memories_share_layers: "camadas",
    memories_export_snapshot: "Exportar Snapshot de Memória",
    memories_all_memories: "Todas as Memórias",
    memories_mention_count: "Menções",
    memories_set_as_center: "Definir como Centro",
    memories_clear: "Limpar",
    memories_center: "Centro",
    memories_no_data: "Ainda não há dados de memória",
    memories_start_chatting: "Comece a conversar com o companheiro IA para criar memórias",
    memories_interest_prefix: "O usuário está interessado em",
    
    // Toast messages
    toast_success: "Sucesso!",
    toast_error: "Erro",
    toast_avatar_generated: "Novo avatar gerado! 🎨",
    toast_avatar_error: "Geração falhou, tente novamente",
    toast_interests_updated: "Interesses atualizados!",
    toast_personality_updated: "Personalidade atualizada!",
    toast_appearance_updated: "Aparência atualizada!",
    toast_language_updated: "Idioma atualizado!",
    toast_save_error: "Falha ao salvar",
    
    // Voice input toasts
    voice_input_start: "Iniciando entrada de voz...",
    voice_input_start_desc: "Por favor fale",
    voice_input_mic_denied: "Permissão do microfone negada",
    voice_input_mic_denied_desc: "Por favor permita o acesso ao microfone nas configurações do seu navegador",
    voice_input_speech_error: "Erro de reconhecimento de voz",
    voice_input_browser_unsupported: "Seu navegador não suporta entrada de voz",
    voice_input_browser_unsupported_desc: "Por favor use o Chrome ou Edge",
    voice_input_mic_error: "Não foi possível acessar o microfone",
    voice_input_mic_error_desc: "Por favor confirme que a permissão do microfone está habilitada",
    
    // Live Voice
    live_voice_title: "Chamada de Voz em Tempo Real",
    live_voice_description: "Conversa em tempo real de baixa latência com",
    live_voice_connecting: "Conectando...",
    live_voice_connected: "Conectado",
    live_voice_listening: "Ouvindo...",
    live_voice_thinking: "Pensando...",
    live_voice_speaking: "está falando",
    live_voice_error: "Erro de Conexão",
    live_voice_disconnected: "Não Conectado",
    live_voice_mic_granted: "Permissão do microfone concedida",
    live_voice_tap_again: "Toque novamente para iniciar a chamada de voz",
    live_voice_interrupt: "Interromper",
    live_voice_low_latency: "Baixa Latência",
    live_voice_native_audio: "Processamento de Áudio Nativo",
    live_voice_interruptible: "Interrompível",
    live_voice_natural_conversation: "Conversa Natural",
    live_voice_thinking_mode: "Modo Pensamento",
    live_voice_deep_response: "Respostas Profundas",
    live_voice_show_transcript: "Mostrar Transcrição",
    live_voice_hide_transcript: "Ocultar Transcrição",
    live_voice_you_said: "Você disse:",
    live_voice_disclaimer: "Clique para iniciar conversa de voz em tempo real. Requer permissão do microfone. As conversas serão salvas como memórias.",
    live_voice_connection_error: "Erro de conexão, por favor tente novamente",
    live_voice_mic_denied: "Permissão do microfone negada",
    live_voice_mic_denied_desc: "Por favor permita o acesso ao microfone nas configurações do seu navegador",
  },
  
  ru: {
    // Common
    loading: "Загрузка...",
    save: "Сохранить",
    cancel: "Отмена",
    next: "Далее",
    previous: "Назад",
    back: "Вернуться",
    confirm: "Подтвердить",
    
    // Auth
    auth_title: "Добро пожаловать",
    auth_description: "Войдите, чтобы продолжить",
    auth_login: "Войти",
    auth_signup: "Регистрация",
    auth_email: "Email",
    auth_password: "Пароль",
    auth_logging_in: "Вход...",
    auth_signing_up: "Регистрация...",
    
    // Onboarding
    onboarding_title: "Настройте своего ИИ-компаньона",
    onboarding_step: "Шаг",
    onboarding_language_title: "Выберите язык",
    onboarding_language_description: "Выберите предпочитаемый язык интерфейса",
    onboarding_name_title: "Назовите своего ИИ-компаньона",
    onboarding_name_description: "Дайте уникальное имя",
    onboarding_name_label: "Имя",
    onboarding_name_placeholder: "например, Эхо, Луна, Друг...",
    onboarding_gender_label: "Предпочтение пола",
    onboarding_gender_male: "Мужской",
    onboarding_gender_female: "Женский",
    onboarding_gender_neutral: "Нейтральный",
    onboarding_mbti_title: "Выберите тип личности",
    onboarding_mbti_description: "MBTI влияет на стиль общения",
    onboarding_proactivity_label: "Уровень активности",
    onboarding_proactivity_passive: "🐢 Пассивный слушатель",
    onboarding_proactivity_active: "🐕 Активная забота",
    onboarding_appearance_title: "Создайте своего питомца",
    onboarding_appearance_description: "Опишите желаемый внешний вид, ИИ создаст персональный аватар",
    onboarding_appearance_label: "Описание внешности",
    onboarding_appearance_placeholder: "например, Пушистый белый лисёнок с розовыми ушками и блестящими голубыми глазами...",
    onboarding_generate_avatar: "Создать аватар",
    onboarding_generating: "Создание...",
    onboarding_regenerate: "Пересоздать",
    onboarding_profile_title: "Расскажите о себе",
    onboarding_profile_description: "Помогите ИИ лучше вас понять",
    onboarding_displayname_label: "Ваше имя",
    onboarding_displayname_placeholder: "Как ИИ должен вас называть?",
    onboarding_interests_label: "Интересы",
    onboarding_interests_placeholder: "Через запятую, например: Музыка, Путешествия, Программирование",
    onboarding_complete: "Начать общение с",
    onboarding_creating: "Создание...",
    
    // Chat
    chat_input_placeholder: "Введите сообщение...",
    chat_voice_hint: "голосовой ввод • Enter отправить • Shift+Enter новая строка",
    chat_new_conversation: "Новый чат",
    chat_today: "Сегодня",
    chat_yesterday: "Вчера",
    chat_this_week: "На этой неделе",
    chat_older: "Ранее",
    chat_welcome_message: "О чём хотите поговорить? Я запомню наши беседы.",
    chat_history: "История чата",
    chat_conversations: "беседы",
    chat_no_conversations: "Пока нет бесед",
    chat_say_something: "Скажите что-нибудь {}...",
    
    // Navigation
    nav_memory_graph: "Граф памяти",
    nav_settings: "Настройки",
    nav_logout: "Выход",
    
    // Chat actions
    chat_rename: "Переименовать",
    chat_pin: "Закрепить",
    chat_unpin: "Открепить",
    chat_delete: "Удалить",
    chat_rename_success: "Беседа переименована",
    chat_rename_error: "Не удалось переименовать беседу",
    chat_pin_success: "Беседа закреплена",
    chat_unpin_success: "Беседа откреплена",
    chat_pin_error: "Не удалось закрепить беседу",
    
    // Errors
    error_create_conversation: "Не удалось создать беседу",
    error_delete_conversation: "Не удалось удалить беседу",
    success_delete_conversation: "Беседа удалена",
    
    settings_title: "Настройки",
    settings_description: "Управляйте профилем и ИИ-компаньоном",
    settings_interests_tab: "Интересы",
    settings_personality_tab: "Личность",
    settings_appearance_tab: "Внешность",
    settings_language_tab: "Язык",
    settings_interests_title: "Ваши интересы",
    settings_interests_description: "Расскажите ИИ о ваших интересах для персонализированных бесед",
    settings_interests_label: "Ваши интересы",
    settings_interests_placeholder: "Через запятую, например: Pokemon, Вино, Музыка, Программирование",
    settings_interests_hint: "например: стратегии Pokemon, вкусы вина, теория музыки...",
    settings_save_interests: "Сохранить интересы",
    settings_personality_title: " Личность (MBTI)",
    settings_personality_description: "Тип MBTI влияет на стиль общения ИИ-компаньона",
    settings_save_personality: "Сохранить личность",
    settings_appearance_title: " Внешность",
    settings_appearance_description: "Опишите желаемый новый внешний вид, ИИ создаст персональный аватар",
    settings_appearance_label: "Новое описание",
    settings_preview_avatar: "Предпросмотр",
    settings_save_appearance: "Сохранить внешность",
    settings_language_title: "Язык интерфейса",
    settings_language_description: "Выберите предпочитаемый язык для интерфейса приложения",
    
    // Memory Graph
    memories_title: "Граф памяти",
    memories_search_placeholder: "Поиск воспоминаний...",
    memories_empty: "Пока нет воспоминаний",
    memories_count: "воспоминаний",
    memories_node_types: "Типы узлов",
    memories_type_person: "Человек",
    memories_type_place: "Место",
    memories_type_event: "Событие",
    memories_type_preference: "Предпочтение",
    memories_type_fact: "Факт",
    memories_type_temporal: "Временной",
    memories_click_node: "Нажмите на узел для просмотра деталей",
    memories_radius_share: "Радиус обмена",
    memories_radius_share_desc: "Выберите центральный узел и установите диапазон обмена",
    memories_select_center: "Пожалуйста, выберите узел как центр обмена",
    memories_share_center: "Установить как центр обмена",
    memories_share_radius: "Радиус обмена",
    memories_share_layers: "слоёв",
    memories_export_snapshot: "Экспорт снимка памяти",
    memories_all_memories: "Все воспоминания",
    memories_mention_count: "Упоминания",
    memories_set_as_center: "Установить как центр",
    memories_clear: "Очистить",
    memories_center: "Центр",
    memories_no_data: "Пока нет данных памяти",
    memories_start_chatting: "Начните общение с ИИ-компаньоном для создания воспоминаний",
    memories_interest_prefix: "Пользователь интересуется",
    
    // Toast messages
    toast_success: "Успешно!",
    toast_error: "Ошибка",
    toast_avatar_generated: "Новый аватар создан! 🎨",
    toast_avatar_error: "Ошибка создания, попробуйте снова",
    toast_interests_updated: "Интересы обновлены!",
    toast_personality_updated: "Личность обновлена!",
    toast_appearance_updated: "Внешность обновлена!",
    toast_language_updated: "Язык обновлён!",
    toast_save_error: "Ошибка сохранения",
    
    // Voice input toasts
    voice_input_start: "Начало голосового ввода...",
    voice_input_start_desc: "Пожалуйста, говорите",
    voice_input_mic_denied: "Доступ к микрофону запрещён",
    voice_input_mic_denied_desc: "Пожалуйста, разрешите доступ к микрофону в настройках браузера",
    voice_input_speech_error: "Ошибка распознавания речи",
    voice_input_browser_unsupported: "Ваш браузер не поддерживает голосовой ввод",
    voice_input_browser_unsupported_desc: "Пожалуйста, используйте Chrome или Edge",
    voice_input_mic_error: "Не удаётся получить доступ к микрофону",
    voice_input_mic_error_desc: "Пожалуйста, убедитесь, что разрешение на микрофон включено",
    
    // Live Voice
    live_voice_title: "Голосовой Звонок в Реальном Времени",
    live_voice_description: "Разговор в реальном времени с низкой задержкой с",
    live_voice_connecting: "Подключение...",
    live_voice_connected: "Подключено",
    live_voice_listening: "Слушаю...",
    live_voice_thinking: "Думаю...",
    live_voice_speaking: "говорит",
    live_voice_error: "Ошибка Подключения",
    live_voice_disconnected: "Не Подключено",
    live_voice_mic_granted: "Разрешение на микрофон получено",
    live_voice_tap_again: "Нажмите снова, чтобы начать голосовой звонок",
    live_voice_interrupt: "Прервать",
    live_voice_low_latency: "Низкая Задержка",
    live_voice_native_audio: "Нативная Обработка Аудио",
    live_voice_interruptible: "Прерываемый",
    live_voice_natural_conversation: "Естественный Разговор",
    live_voice_thinking_mode: "Режим Размышления",
    live_voice_deep_response: "Глубокие Ответы",
    live_voice_show_transcript: "Показать Транскрипцию",
    live_voice_hide_transcript: "Скрыть Транскрипцию",
    live_voice_you_said: "Вы сказали:",
    live_voice_disclaimer: "Нажмите, чтобы начать голосовой разговор в реальном времени. Требуется разрешение на микрофон. Разговоры будут сохранены как воспоминания.",
    live_voice_connection_error: "Ошибка подключения, попробуйте снова",
    live_voice_mic_denied: "Доступ к микрофону запрещён",
    live_voice_mic_denied_desc: "Пожалуйста, разрешите доступ к микрофону в настройках браузера",
  },
  
  ja: {
    // Common
    loading: "読み込み中...",
    save: "保存",
    cancel: "キャンセル",
    next: "次へ",
    previous: "前へ",
    back: "戻る",
    confirm: "確認",
    
    // Auth
    auth_title: "ようこそ",
    auth_description: "ログインして続行",
    auth_login: "ログイン",
    auth_signup: "新規登録",
    auth_email: "メールアドレス",
    auth_password: "パスワード",
    auth_logging_in: "ログイン中...",
    auth_signing_up: "登録中...",
    
    // Onboarding
    onboarding_title: "AIコンパニオンを設定",
    onboarding_step: "ステップ",
    onboarding_language_title: "言語を選択",
    onboarding_language_description: "お好みのインターフェース言語を選択してください",
    onboarding_name_title: "AIコンパニオンに名前をつける",
    onboarding_name_description: "ユニークな名前をつけましょう",
    onboarding_name_label: "名前",
    onboarding_name_placeholder: "例：エコー、ルナ、バディ...",
    onboarding_gender_label: "性別の好み",
    onboarding_gender_male: "男性的",
    onboarding_gender_female: "女性的",
    onboarding_gender_neutral: "中性",
    onboarding_mbti_title: "性格タイプを選択",
    onboarding_mbti_description: "MBTIは会話スタイルに影響します",
    onboarding_proactivity_label: "積極性レベル",
    onboarding_proactivity_passive: "🐢 受動的リスナー",
    onboarding_proactivity_active: "🐕 積極的ケア",
    onboarding_appearance_title: "ペットコンパニオンをデザイン",
    onboarding_appearance_description: "希望の外見を説明すると、AIがカスタムアバターを生成します",
    onboarding_appearance_label: "外見の説明",
    onboarding_appearance_placeholder: "例：ピンクの耳の中とキラキラした青い目を持つふわふわの白いキツネ...",
    onboarding_generate_avatar: "ペットアバターを生成",
    onboarding_generating: "生成中...",
    onboarding_regenerate: "再生成",
    onboarding_profile_title: "あなたについて教えてください",
    onboarding_profile_description: "AIがあなたをより理解するのに役立ちます",
    onboarding_displayname_label: "あなたの名前",
    onboarding_displayname_placeholder: "AIにどう呼ばれたいですか？",
    onboarding_interests_label: "趣味・興味",
    onboarding_interests_placeholder: "カンマ区切り、例：音楽、旅行、プログラミング",
    onboarding_complete: "とチャットを始める",
    onboarding_creating: "作成中...",
    
    // Chat
    chat_input_placeholder: "メッセージを入力...",
    chat_voice_hint: "音声認識 • Enter で送信 • Shift+Enter で改行",
    chat_new_conversation: "新規チャット",
    chat_today: "今日",
    chat_yesterday: "昨日",
    chat_this_week: "今週",
    chat_older: "それ以前",
    chat_welcome_message: "何についてお話しましょうか？会話を覚えておきます。",
    chat_history: "チャット履歴",
    chat_conversations: "件の会話",
    chat_no_conversations: "まだ会話がありません",
    chat_say_something: "{}に何か言う...",
    
    // Navigation
    nav_memory_graph: "メモリーグラフ",
    nav_settings: "設定",
    nav_logout: "ログアウト",
    
    // Chat actions
    chat_rename: "名前を変更",
    chat_pin: "ピン留め",
    chat_unpin: "ピン留め解除",
    chat_delete: "削除",
    chat_rename_success: "会話の名前を変更しました",
    chat_rename_error: "会話の名前変更に失敗しました",
    chat_pin_success: "会話をピン留めしました",
    chat_unpin_success: "会話のピン留めを解除しました",
    chat_pin_error: "会話のピン留めに失敗しました",
    
    // Errors
    error_create_conversation: "会話の作成に失敗しました",
    error_delete_conversation: "会話の削除に失敗しました",
    success_delete_conversation: "会話を削除しました",
    
    settings_title: "設定",
    settings_description: "プロフィールとAIコンパニオンを管理",
    settings_interests_tab: "趣味",
    settings_personality_tab: "性格",
    settings_appearance_tab: "外見",
    settings_language_tab: "言語",
    settings_interests_title: "あなたの趣味",
    settings_interests_description: "パーソナライズされた会話のためにAIに趣味を伝えてください",
    settings_interests_label: "あなたの趣味",
    settings_interests_placeholder: "カンマ区切り、例：ポケモン、ワイン、音楽、プログラミング",
    settings_interests_hint: "例：ポケモン戦略、ワインの味わい、音楽理論...",
    settings_save_interests: "趣味を保存",
    settings_personality_title: "の性格 (MBTI)",
    settings_personality_description: "MBTIタイプはAIコンパニオンの会話スタイルに影響します",
    settings_save_personality: "性格を保存",
    settings_appearance_title: "の外見",
    settings_appearance_description: "希望の新しい外見を説明すると、AIがカスタムアバターを生成します",
    settings_appearance_label: "新しい外見の説明",
    settings_preview_avatar: "プレビュー",
    settings_save_appearance: "外見を保存",
    settings_language_title: "インターフェース言語",
    settings_language_description: "アプリインターフェースの希望言語を選択してください",
    
    // Memory Graph
    memories_title: "メモリーグラフ",
    memories_search_placeholder: "メモリーを検索...",
    memories_empty: "まだメモリーがありません",
    memories_count: "メモリー",
    memories_node_types: "ノードタイプ",
    memories_type_person: "人物",
    memories_type_place: "場所",
    memories_type_event: "イベント",
    memories_type_preference: "好み",
    memories_type_fact: "事実",
    memories_type_temporal: "時間的",
    memories_click_node: "詳細を見るにはノードをクリック",
    memories_radius_share: "半径シェア",
    memories_radius_share_desc: "中心ノードを選択してシェア範囲を設定",
    memories_select_center: "シェアセンターとしてノードを選択してください",
    memories_share_center: "シェアセンターに設定",
    memories_share_radius: "シェア半径",
    memories_share_layers: "レイヤー",
    memories_export_snapshot: "メモリースナップショットをエクスポート",
    memories_all_memories: "すべてのメモリー",
    memories_mention_count: "言及回数",
    memories_set_as_center: "センターに設定",
    memories_clear: "クリア",
    memories_center: "センター",
    memories_no_data: "まだメモリーデータがありません",
    memories_start_chatting: "AIコンパニオンとチャットを開始してメモリーを作成",
    memories_interest_prefix: "ユーザーは興味があります",
    
    // Toast messages
    toast_success: "成功！",
    toast_error: "エラー",
    toast_avatar_generated: "新しいアバターが生成されました！🎨",
    toast_avatar_error: "生成に失敗しました。再試行してください",
    toast_interests_updated: "趣味が更新されました！",
    toast_personality_updated: "性格が更新されました！",
    toast_appearance_updated: "外見が更新されました！",
    toast_language_updated: "言語が更新されました！",
    toast_save_error: "保存に失敗しました",
    
    // Voice input toasts
    voice_input_start: "音声入力を開始...",
    voice_input_start_desc: "話してください",
    voice_input_mic_denied: "マイク許可が拒否されました",
    voice_input_mic_denied_desc: "ブラウザ設定でマイクへのアクセスを許可してください",
    voice_input_speech_error: "音声認識エラー",
    voice_input_browser_unsupported: "お使いのブラウザは音声入力に対応していません",
    voice_input_browser_unsupported_desc: "ChromeまたはEdgeをご利用ください",
    voice_input_mic_error: "マイクにアクセスできません",
    voice_input_mic_error_desc: "マイクの許可が有効になっていることを確認してください",
    
    // Live Voice
    live_voice_title: "リアルタイム音声通話",
    live_voice_description: "との低遅延リアルタイム会話",
    live_voice_connecting: "接続中...",
    live_voice_connected: "接続済み",
    live_voice_listening: "聞いています...",
    live_voice_thinking: "考えています...",
    live_voice_speaking: "が話しています",
    live_voice_error: "接続エラー",
    live_voice_disconnected: "未接続",
    live_voice_mic_granted: "マイク許可が付与されました",
    live_voice_tap_again: "もう一度タップして音声通話を開始",
    live_voice_interrupt: "中断する",
    live_voice_low_latency: "低遅延",
    live_voice_native_audio: "ネイティブオーディオ処理",
    live_voice_interruptible: "中断可能",
    live_voice_natural_conversation: "自然な会話",
    live_voice_thinking_mode: "思考モード",
    live_voice_deep_response: "深い応答",
    live_voice_show_transcript: "トランスクリプトを表示",
    live_voice_hide_transcript: "トランスクリプトを非表示",
    live_voice_you_said: "あなたが言った:",
    live_voice_disclaimer: "クリックしてリアルタイム音声会話を開始。マイク許可が必要です。会話は記憶として保存されます。",
    live_voice_connection_error: "接続エラー、もう一度お試しください",
    live_voice_mic_denied: "マイク許可が拒否されました",
    live_voice_mic_denied_desc: "ブラウザ設定でマイクへのアクセスを許可してください",
  },
};

export function getTranslation(lang: LanguageCode): TranslationKeys {
  return translations[lang] || translations.en;
}

export default translations;
