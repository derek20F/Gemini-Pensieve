# Pensieve

Pensieve is a personal AI companion that leverages multiple Gemini 3 features to deliver a sophisticated, memory-aware conversational experience.
Core Gemini Features Used
1. Gemini 3 Flash for Chat (gemini-3-flash-preview)
Powers real-time streaming conversations with built-in Google Search for grounded responses. Dynamic system prompts incorporate MBTI-based personality and retrieved memory context.
2. Gemini Embedding Model (gemini-embedding-001)
Generates 768-dimensional vectors enabling semantic memory operations across the entire pipeline.
3. Gemini 3 Pro Image Generation (gemini-3-pro-image-preview)
Creates personalized kawaii-style AI companion avatars from user descriptions.
4. LLM-Powered Memory Pipeline (Mem0-Inspired)
The memory system uses Gemini 3 Flash for multi-phase processing:
Semantic Chunking: Long content (e.g., diaries) is segmented by date headers or paragraphs
Fact Extraction: LLM extracts atomic facts and entity triplets (e.g., "Alice is_girlfriend_of User")
Deduplication: Each extracted fact is embedded and compared against existing memories via vector similarity (threshold 0.7)
Tool-Calling Decision: LLM determines operation—ADD (new), UPDATE (merge), DELETE (forget), or NOOP (duplicate)
Graph Evolution: Entity relationships update the knowledge graph with weighted edges
5. Dual RAG Retrieval
Memory retrieval combines vector similarity search (HNSW index) with entity-centric traversal, fetching related memories through graph connections. Temporal prioritization resolves conflicting information by favoring recent update


