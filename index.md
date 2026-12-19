---
layout: kb-page
title: 嵌入式工程知识库
---

<p class="kb-lead">
面向有经验嵌入式工程师的技术拆解与可复用工程手册：聚焦<strong>定量模型、形式化边界、方案取舍、失效分析与可操作验证</strong>。全部内容基于通用原理与公开标准，不涉及任何具体公司、产品或项目细节。
</p>

## 知识体系

<div class="kb-grid">
{% for topic in site.data.topics %}
  {% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}
  <div class="kb-card">
    <div>
      <div class="kb-card-badge">{{ topic.badge }}</div>
      <div class="kb-card-title">
        <a href="{{ '/topics/#' | append: topic.slug | relative_url }}">{{ topic.id }}</a>
      </div>
      <p class="kb-card-desc">{{ topic.description }}</p>
    </div>
    <div class="kb-card-meta">
      共 {{ topic_posts.size }} 篇 &middot; <a href="{{ '/topics/#' | append: topic.slug | relative_url }}">进入专题 &rarr;</a>
    </div>
  </div>
{% endfor %}
  <div class="kb-card">
    <div>
      <div class="kb-card-badge">速查 · 清单 · 模板</div>
      <div class="kb-card-title">
        <a href="{{ '/playbooks/' | relative_url }}">工程复用手册</a>
      </div>
      <p class="kb-card-desc">可直接复用到新项目的发布门禁、上板安全、AI Skill 安装与设计、端到端 Bring-up 及脱敏清单。</p>
    </div>
    <div class="kb-card-meta">
      6 套通用清单 &middot; <a href="{{ '/playbooks/' | relative_url }}">打开手册 &rarr;</a>
    </div>
  </div>
</div>

## 全部文章（按时间倒序）

<ul class="kb-post-list">
{% for post in site.posts %}
  <li class="kb-post-item">
    <div class="kb-post-head">
      <span class="kb-date">{{ post.date | date: "%Y-%m-%d" }}</span>
      {% for cat in post.categories %}
        {% assign topic_obj = site.data.topics | where: "id", cat | first %}
        {% if topic_obj %}
          <a class="kb-pill" href="{{ '/topics/#' | append: topic_obj.slug | relative_url }}">{{ cat }}</a>
        {% else %}
          <span class="kb-pill">{{ cat }}</span>
        {% endif %}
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
