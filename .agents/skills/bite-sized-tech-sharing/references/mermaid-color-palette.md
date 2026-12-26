# 色彩鲜明 Mermaid 语义配色规范（亮/暗双主题高对比）

为保证流程框图色彩鲜明、重点一眼可见，且在浅色与深色模式下文字对比度均保持清晰（避免浅底浅字或暗底暗字），所有 `flowchart` 统一复用以下 6 类语义 `classDef`：

```mermaid
classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;
```

## 语义映射表

| 类名 | 色系 | 适用节点类型 |
| --- | --- | --- |
| `blue` | 深海蓝 | 主控流程、正常数据流、默认控制通道 |
| `green` | 翡翠绿 | 校验通过、安全稳态、正确做法、自动恢复 |
| `amber` | 琥珀橙 | 边界判定、限幅钳位、告警/试运行过渡态 |
| `red` | 绯红 | 错误路径、硬件故障、Bus-Off、死锁/阻断、急停 |
| `purple` | 靛紫 | 物理硬件、Flash/TCM/DMA、外设控制器、调试探针 |
| `teal` | 青碧 | 观测寄存器、诊断工具、自动化测试脚本、静态断言 |

## 绘图防呆细则

1. **标签含括号或冒号一律加双引号**：例如 `A["步骤 1：校验 CRC32 (256 B)"]:::blue`，防止 Mermaid 解析报错。
2. **换行统一用 `<br/>`**：每个节点文字不超过 2 至 3 行，每行不超过 16 个汉字，保持方框紧凑饱满。
3. **`subgraph` 标题简洁带图标语义**：例如 `subgraph BAD["错误路径：无容差直接锁存"]`，并在子图外部对内部节点施加对应颜色类。
4. **`stateDiagram-v2` 与 `sequenceDiagram`**：`stateDiagram-v2` 可使用 `classDef` 为关键状态着色（如正常绿、试运行橙、故障红）；`sequenceDiagram` 使用 `rect rgba(...)` 高亮关键竞态或保护窗口。
