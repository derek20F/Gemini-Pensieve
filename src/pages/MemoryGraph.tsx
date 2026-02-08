import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import ForceGraph2D, { NodeObject, LinkObject } from "react-force-graph-2d";
import { useAuth } from "@/contexts/auth";
import { useLanguage } from "@/contexts/language";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { ArrowLeft, Brain, RefreshCw, Share2, X } from "lucide-react";
import { toast } from "sonner";

interface Memory {
  id: string;
  content: string;
  entity_type: string;
  entity_name: string | null;
  mention_count: number;
  created_at: string;
  is_active: boolean;
}

interface MemoryEntity {
  id: string;
  name: string;
  entity_type: string;
  mention_count: number;
  description: string | null;
}

interface EntityRelationship {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  relationship_type: string;
  relationship_text: string;
  is_valid: boolean;
}

interface GraphNode extends NodeObject {
  id: string;
  name: string;
  type: string;
  content: string;
  mentionCount: number;
  color: string;
}

interface GraphLink extends LinkObject {
  source: string;
  target: string;
  type: string;
  label: string;
  color: string;
}

const TYPE_COLORS: Record<string, string> = {
  person: "#8b5cf6",    // purple
  Person: "#8b5cf6",
  place: "#06b6d4",     // cyan
  Location: "#06b6d4",
  event: "#f59e0b",     // amber
  Event: "#f59e0b",
  preference: "#10b981", // emerald
  Concept: "#10b981",
  fact: "#6366f1",      // indigo
  Organization: "#3b82f6", // blue
  temporal: "#f43f5e",   // rose
};

const RELATIONSHIP_COLORS: Record<string, string> = {
  relates_to: "#64748b",
  contradicts: "#ef4444",
  supports: "#22c55e",
  temporal_sequence: "#3b82f6",
  supersedes: "#a855f7",
};

export default function MemoryGraph() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const graphRef = useRef<any>();
  
  const [memories, setMemories] = useState<Memory[]>([]);
  const [entities, setEntities] = useState<MemoryEntity[]>([]);
  const [entityRelationships, setEntityRelationships] = useState<EntityRelationship[]>([]);
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; links: GraphLink[] }>({ nodes: [], links: [] });
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [shareRadius, setShareRadius] = useState([2]);
  const [shareCenter, setShareCenter] = useState<string | null>(null);

  // Fetch memories, entities and entity_relationships
  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      const [memoriesRes, entitiesRes, relationshipsRes] = await Promise.all([
        supabase
          .from("memories")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .order("mention_count", { ascending: false }),
        supabase
          .from("memory_entities" as any)
          .select("id, name, entity_type, mention_count, description")
          .eq("user_id", user.id)
          .order("mention_count", { ascending: false })
          .limit(100),
        supabase
          .from("entity_relationships" as any)
          .select("id, source_entity_id, target_entity_id, relationship_type, relationship_text, is_valid")
          .eq("user_id", user.id)
          .eq("is_valid", true)
          .limit(200),
      ]);

      if (memoriesRes.error) throw memoriesRes.error;

      setMemories(memoriesRes.data || []);
      setEntities((entitiesRes.data as unknown as MemoryEntity[]) || []);
      setEntityRelationships((relationshipsRes.data as unknown as EntityRelationship[]) || []);
    } catch (error) {
      console.error("Error fetching memory data:", error);
      toast.error(t.toast_error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Build graph data combining entity graph AND memory nodes
  // Ensures all memories (including interests) are visible as nodes
  useEffect(() => {
    const nodes: GraphNode[] = [];
    const links: GraphLink[] = [];
    const nodeIdSet = new Set<string>();
    const entityNameSet = new Set<string>(); // Track entity names to avoid duplicates

    // Step 1: Add entity graph nodes (from memory_entities + entity_relationships)
    for (const entity of entities) {
      nodeIdSet.add(entity.id);
      entityNameSet.add(entity.name.toLowerCase());
      nodes.push({
        id: entity.id,
        name: entity.name,
        type: entity.entity_type,
        content: entity.description || entity.name,
        mentionCount: entity.mention_count,
        color: TYPE_COLORS[entity.entity_type] || "#6366f1",
      });
    }

    // Step 2: Add entity relationships as links
    for (const rel of entityRelationships) {
      if (nodeIdSet.has(rel.source_entity_id) && nodeIdSet.has(rel.target_entity_id)) {
        links.push({
          source: rel.source_entity_id,
          target: rel.target_entity_id,
          type: rel.relationship_type,
          label: rel.relationship_text,
          color: RELATIONSHIP_COLORS[rel.relationship_type] || "#64748b",
        });
      }
    }

    // Step 3: Add memories that are NOT already represented by an entity node
    // This ensures interests, preferences, facts etc. always show up
    for (const memory of memories) {
      const memName = (memory.entity_name || "").toLowerCase();
      // Skip if already represented by an entity node
      if (memName && entityNameSet.has(memName)) continue;
      // Also skip if content is too generic
      if (!memory.entity_name && !memory.content) continue;

      nodes.push({
        id: memory.id,
        name: memory.entity_name || memory.content.slice(0, 20) + "...",
        type: memory.entity_type,
        content: memory.content,
        mentionCount: memory.mention_count,
        color: TYPE_COLORS[memory.entity_type] || "#6366f1",
      });
    }

    setGraphData({ nodes, links });
  }, [memories, entities, entityRelationships]);

  // Handle node click
  const handleNodeClick = useCallback((node: NodeObject) => {
    setSelectedNode(node as GraphNode);
    
    if (graphRef.current) {
      graphRef.current.centerAt(node.x, node.y, 1000);
      graphRef.current.zoom(2, 1000);
    }
  }, []);

  // Get nodes within radius of center
  const getNodesInRadius = useCallback((centerId: string, radius: number): Set<string> => {
    const result = new Set<string>([centerId]);
    let frontier = new Set<string>([centerId]);

    for (let i = 0; i < radius; i++) {
      const newFrontier = new Set<string>();
      
      for (const nodeId of frontier) {
        for (const rel of entityRelationships) {
          if (rel.source_entity_id === nodeId && !result.has(rel.target_entity_id)) {
            newFrontier.add(rel.target_entity_id);
          }
          if (rel.target_entity_id === nodeId && !result.has(rel.source_entity_id)) {
            newFrontier.add(rel.source_entity_id);
          }
        }
      }
      
      newFrontier.forEach((id) => result.add(id));
      frontier = newFrontier;
    }

    return result;
  }, [entityRelationships]);

  // Export subgraph
  const exportSubgraph = useCallback(() => {
    if (!shareCenter) {
      toast.error(t.memories_select_center);
      return;
    }

    const nodesInRadius = getNodesInRadius(shareCenter, shareRadius[0]);
    const subNodes = graphData.nodes.filter((n) => nodesInRadius.has(n.id));
    
    const exportData = {
      nodes: subNodes.map((n) => ({
        name: n.name,
        type: n.type,
        content: n.content,
      })),
      relationships: graphData.links
        .filter((l) => {
          const sourceId = typeof l.source === 'string' ? l.source : (l.source as any)?.id;
          const targetId = typeof l.target === 'string' ? l.target : (l.target as any)?.id;
          return nodesInRadius.has(sourceId) && nodesInRadius.has(targetId);
        })
        .map((l) => ({
          type: l.type,
          label: (l as GraphLink).label,
        })),
      exported_at: new Date().toISOString(),
      center_node: graphData.nodes.find((n) => n.id === shareCenter)?.name,
      radius: shareRadius[0],
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `memory-snapshot-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast.success(`${t.memories_export_snapshot}: ${subNodes.length}`);
  }, [shareCenter, shareRadius, getNodesInRadius, graphData]);

  return (
    <div className="h-screen bg-background flex overflow-hidden">
      {/* Main Graph Area */}
      <div className="flex-1 relative h-full">
        {/* Header */}
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => navigate("/chat")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-2 bg-background/80 backdrop-blur px-3 py-2 rounded-lg border">
            <Brain className="w-5 h-5 text-primary" />
            <span className="font-semibold">{t.memories_title}</span>
            <Badge variant="secondary">
              {entities.length > 0 
                ? `${entities.length} ${t.memories_count}` 
                : `${memories.length} ${t.memories_count}`
              }
            </Badge>
          </div>
          <Button variant="outline" size="icon" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {/* Legend */}
        <div className="absolute top-4 right-4 z-10 bg-background/80 backdrop-blur p-3 rounded-lg border">
          <div className="text-xs font-medium mb-2">{t.memories_node_types}</div>
          <div className="space-y-1">
            {[
              { type: "person", label: t.memories_type_person },
              { type: "place", label: t.memories_type_place },
              { type: "event", label: t.memories_type_event },
              { type: "preference", label: t.memories_type_preference },
              { type: "fact", label: t.memories_type_fact },
              { type: "temporal", label: t.memories_type_temporal },
            ].map(({ type, label }) => (
              <div key={type} className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: TYPE_COLORS[type] }} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Graph */}
        {graphData.nodes.length > 0 ? (
          <ForceGraph2D
            ref={graphRef}
            graphData={graphData}
            nodeLabel={(node: any) => node.content}
            nodeColor={(node: any) => {
              if (shareCenter && shareCenter === node.id) return "#fbbf24";
              if (shareCenter) {
                const inRadius = getNodesInRadius(shareCenter, shareRadius[0]);
                if (!inRadius.has(node.id)) return "#374151";
              }
              return node.color;
            }}
            nodeRelSize={6}
            linkColor={(link: any) => link.color}
            linkWidth={2}
            linkDirectionalParticles={2}
            linkDirectionalParticleSpeed={0.005}
            linkLabel={(link: any) => link.type}
            onNodeClick={handleNodeClick}
            backgroundColor="transparent"
            width={typeof window !== "undefined" ? window.innerWidth - 320 : 800}
            height={typeof window !== "undefined" ? window.innerHeight : 600}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-muted-foreground">
              <Brain className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p>{t.memories_no_data}</p>
              <p className="text-sm">{t.memories_start_chatting}</p>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar */}
      <div className="w-80 border-l border-border bg-card p-4 flex flex-col h-full overflow-hidden">
        {/* Selected Node Info */}
        {selectedNode ? (
          <Card className="mb-4">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <Badge style={{ backgroundColor: TYPE_COLORS[selectedNode.type] || "#6366f1" }}>
                  {selectedNode.type}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => setSelectedNode(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <CardTitle className="text-base">{selectedNode.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-2">{selectedNode.content}</p>
              <div className="text-xs text-muted-foreground">
                {t.memories_mention_count}: {selectedNode.mentionCount}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-3"
                onClick={() => setShareCenter(selectedNode.id)}
              >
                <Share2 className="w-4 h-4 mr-2" />
                {t.memories_share_center}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="text-sm text-muted-foreground mb-4 p-4 border border-dashed rounded-lg text-center">
            {t.memories_click_node}
          </div>
        )}

        {/* Radius Share */}
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{t.memories_radius_share}</CardTitle>
            <CardDescription className="text-xs">
              {t.memories_radius_share_desc}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {shareCenter ? (
              <>
                <div className="text-xs">
                  {t.memories_center}: {graphData.nodes.find((n) => n.id === shareCenter)?.name || t.memories_center}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-2 h-6"
                    onClick={() => setShareCenter(null)}
                  >
                    {t.memories_clear}
                  </Button>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>{t.memories_share_radius}</span>
                    <span>{shareRadius[0]} {t.memories_share_layers}</span>
                  </div>
                  <Slider
                    value={shareRadius}
                    onValueChange={setShareRadius}
                    min={1}
                    max={5}
                    step={1}
                  />
                </div>
                <Button className="w-full gradient-pensieve" onClick={exportSubgraph}>
                  {t.memories_export_snapshot}
                </Button>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t.memories_select_center}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Memory List */}
        <div className="flex-1 flex flex-col min-h-0">
          <h3 className="font-medium text-sm mb-2">{t.memories_all_memories}</h3>
          <ScrollArea className="flex-1">
            <div className="space-y-2 pr-2">
              {memories.map((memory) => (
                <div
                  key={memory.id}
                  className="p-2 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => {
                    const node = graphData.nodes.find((n) => n.name === memory.entity_name || n.content === memory.content);
                    if (node) handleNodeClick(node);
                  }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: TYPE_COLORS[memory.entity_type] }}
                    />
                    <span className="text-xs font-medium truncate">
                      {memory.entity_name || memory.entity_type}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {memory.content}
                  </p>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
