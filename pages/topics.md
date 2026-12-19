---
layout: kb-page
title: 知识地图
permalink: /topics/
---

<p class="kb-lead">
全站文章按 <strong>L1 至 L5 五层嵌入式工程架构</strong>组织，由底层存储与实时内核逐级向上延伸至通信协议、测试取证与工程治理，方便按系统层级快速定位与交叉跳转。
</p>

```mermaid
flowchart LR
    L1["L1 存储与可靠性<br/>A/B 掉电安全"] --> L2["L2 实时系统与架构<br/>内存 · 双核 · RTOS"]
    L2 --> L3["L3 通信与协议<br/>CAN-FD · 校验 · 多路 USB"]
    L2 --> L4["L4 调试与测试方法<br/>主机单测 · 统计取证"]
    L3 --> L4
    L4 --> L5["L5 工程治理与 AI 研发<br/>门禁 · 离线字典 · Skill"]
```

<div class="kb-tag-cloud">
{% assign ordered_slugs = "storage,architecture,communication,verification,engineering" | split: "," %}
{% for slug in ordered_slugs %}
  {% assign topic = site.data.topics | where: "slug", slug | first %}
  {% if topic %}
    {% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}
    <a class="kb-tag-chip" href="#{{ topic.slug }}">{{ topic.layer }} · {{ topic.id }} ({{ topic_posts.size }})</a>
  {% endif %}
{% endfor %}
  <a class="kb-tag-chip" href="{{ '/playbooks/' | relative_url }}">工程复用手册 &rarr;</a>
</div>

{% for slug in ordered_slugs %}
{% assign topic = site.data.topics | where: "slug", slug | first %}
{% if topic %}
{% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}

<h2 id="{{ topic.slug }}"><span class="kb-layer-badge kb-layer-{{ topic.layer }}">{{ topic.layer }}</span> {{ topic.id }}</h2>

<div class="kb-section-note">
  <strong>架构职责</strong>：{{ topic.description }}<br>
  <strong>推荐阅读顺序</strong>：{{ topic.reading_order }}
</div>

{% if topic_posts.size > 0 %}
<ul class="kb-post-list">
  {% for post in topic_posts %}
  <li class="kb-post-item">
    <div class="kb-post-head">
      <span class="kb-date">{{ post.date | date: "%Y-%m-%d" }}</span>
      {% if post.series %}
        <span class="kb-pill">深度实战专题 {{ post.series_order }}</span>
      {% endif %}
      {% for tag in post.tags limit:4 %}
        <a class="kb-tag-chip" href="{{ '/tags/#' | append: tag | relative_url }}">#{{ tag }}</a>
      {% endfor %}
    </div>
    <div class="kb-post-title">
      <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
    </div>
    {% if post.summary %}
    <p class="kb-post-summary">{{ post.summary }}</p>
    {% endif %}
  </li>
  {% endfor %}
</ul>
{% else %}
<p>该层级专题尚在整理中。</p>
{% endif %}
{% endif %}
{% endfor %}
