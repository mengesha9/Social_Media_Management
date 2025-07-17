import { Character, useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { Edge, Node, Position, ReactFlow, ReactFlowInstance, Viewport } from "@xyflow/react"
import React, { useCallback, useState, useMemo, useRef, useEffect } from "react"
import CustomNode from "./graph-node"
import "@xyflow/react/dist/style.css"
import "./flowstyles.css"

interface TreeNode {
  character: Character
  children: TreeNode[]
  level: number
  x: number
  y: number
  prevX: number | null
  prevY: number | null
  prevName: string | null
  prevId: string | null
}

const buildTree = (characters: Character[]): TreeNode[] => {
  const nodeMap = new Map<string, TreeNode>()

  characters.forEach((char) => {
    nodeMap.set(char.id, {
      character: char,
      children: [],
      level: 0,
      x: 0,
      y: 0,
      prevX: null,
      prevY: null,
      prevName: null,
      prevId: null,
    })
  })

  const roots: TreeNode[] = []
  characters.forEach((char) => {
    const node = nodeMap.get(char.id)!
    if (char.previousId) {
      const parent = nodeMap.get(char.previousId)
      if (parent) {
        parent.children.push(node)
      }
    } else {
      roots.push(node)
    }
  })

  const calculateLevels = (node: TreeNode, level: number) => {
    node.level = level
    node.children.forEach((child) => calculateLevels(child, level + 1))
  }

  roots.forEach((root) => calculateLevels(root, 0))

  const levelWidth = 250
  const nodeHeight = 150
  const levelNodes = new Map<number, TreeNode[]>()

  const groupByLevel = (node: TreeNode) => {
    if (!levelNodes.has(node.level)) {
      levelNodes.set(node.level, [])
    }
    levelNodes.get(node.level)!.push(node)
    node.children.forEach(groupByLevel)
  }

  roots.forEach(groupByLevel)
  const totalHeight = levelNodes.size * nodeHeight

  levelNodes.forEach((nodes, level) => {
    const totalWidth = Math.max(0, (nodes.length - 1) * levelWidth)
    const startX = -totalWidth / 2

    nodes.forEach((node, index) => {
      const parentNode = levelNodes
        .get(node.level - 1)
        ?.find((n) => n.character.id === node.character.previousId)
      if (parentNode) {
        node.prevX = parentNode.x
        node.prevY = parentNode.y
        node.prevName = parentNode.character.name
        node.prevId = parentNode.character.id
      }
      node.x = startX + index * levelWidth
      node.y = level * nodeHeight - totalHeight
    })
  })

  return Array.from(nodeMap.values())
}

const getPathToRoot = (characterId: string, characters: Character[]): string[] => {
  const path: string[] = []
  let currentId: string | null = characterId

  while (currentId) {
    const character = characters.find((c) => c.id === currentId)
    if (!character) break

    if (character.previousId) {
      path.push(`${character.previousId}-${currentId}`)
    }
    currentId = character.previousId
  }

  return path
}

export default function FileGraph() {
  const { agentData, isLoading, characters } = useAgentAnalytics()
  const viewportRef = useRef<HTMLDivElement>(null)

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)

  const handleNodeHover = useCallback((nodeId: string | null) => {
    setHoveredNodeId(nodeId)
  }, [])

  const { nodes, edges } = useMemo(() => {
    if (!agentData.characterId) return { nodes: [], edges: [] }
    const treeNodes = buildTree(characters)

    // Get active character's path to root
    const activeCharacterPath = getPathToRoot(agentData.characterId, characters)

    // Get hovered character's path to root
    const hoveredCharacterPath = hoveredNodeId ? getPathToRoot(hoveredNodeId, characters) : []

    const reactFlowNodes: Node[] = treeNodes.map((node) => {
      const isCurrent = agentData.characterId === node.character.id

      return {
        id: node.character.id,
        type: "customNode",
        position: { x: node.x, y: node.y },
        zIndex: node.level,
        style: {
          cursor: "default",
        },
        data: {
          id: node.character.id,
          character: node.character,
          isCurrent: isCurrent,
          previousName: node.prevName,
          previousId: node.prevId,
          x: node.x,
          y: node.y,
          prevX: node.prevX,
          prevY: node.prevY,
          onNodeHover: handleNodeHover,
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
      }
    })

    const reactFlowEdges: Edge[] = characters
      .filter((char) => char.previousId)
      .map((char) => {
        const edgeId = `${char.previousId}-${char.id}`
        const isActiveEdge = activeCharacterPath.includes(edgeId)
        const isHoveredEdge = hoveredCharacterPath.includes(edgeId)

        return {
          id: edgeId,
          source: char.previousId!,
          target: char.id,
          sourceHandle: char.previousId!,
          targetHandle: char.id,
          zIndex: isActiveEdge ? 3 : isHoveredEdge ? 2 : 1,
          type: "smoothstep",
          interactionWidth: 0,
          pathOptions: {
            borderRadius: 16,
          },
          style: {
            pointerEvents: "auto",
            stroke: isActiveEdge
              ? "color-mix(in oklab, var(--color-primary) 50%, var(--color-background))"
              : isHoveredEdge
                ? "color-mix(in oklab, var(--color-muted-foreground) 50%, var(--color-background))"
                : "var(--color-muted)",
            strokeWidth: isActiveEdge ? 3 : 2,
          },
        }
      })

    return { nodes: reactFlowNodes, edges: reactFlowEdges }
  }, [agentData.characterId, hoveredNodeId, characters, handleNodeHover])

  const nodeTypes = useMemo(() => ({ customNode: CustomNode }), [])

  if (isLoading || !agentData.characterId) return <div>Loading...</div>

  return (
    <div className="h-[75vh] w-full">
      <ReactFlow
        ref={viewportRef}
        id="graph-viewport"
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{
          nodes: agentData.character?.previousId
            ? [{ id: agentData.characterId }, { id: agentData.character.previousId }]
            : [{ id: agentData.characterId }],
          padding: 0.2,
          maxZoom: 0.9,
          minZoom: 0.5,
        }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={true}
        minZoom={0.5}
        maxZoom={1.5}
      />
    </div>
  )
}
