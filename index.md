---
layout: kb-page
title: 嵌入式工程知识库
---

<p class="kb-lead">
面向有经验嵌入式工程师的<strong>分层技术图谱与可复用工程手册</strong>：聚焦定量模型、形式化边界、失效分析、架构治理与可操作验证。全部内容基于通用原理与公开标准，不涉及任何具体公司、产品或项目细节。
</p>

## 五层知识架构全景

```mermaid
flowchart TB
    L5["L5 工程治理与 AI 研发<br/>机器化架构门禁 · 离线 HTML 字典 · AI Skill 协同"]
    L4["L4 调试与测试方法<br/>主机侧原生单测 · 偶发故障统计取证"]
    L3["L3 通信与协议<br/>CAN-FD · 校验漏检防御 · 多路 USB 零拷贝帧池"]
    L2["L2 实时系统与架构<br/>链接脚本 · 非对称双核实时控制 · RTOS 优先级治理"]
    L1["L1 存储与可靠性<br/>非易失 Flash · 掉电安全 A/B 双槽"]

    L5 --> L4
    L5 --> L3
    L5 --> L2
    L4 --> L3
    L4 --> L2
    L3 --> L2
    L2 --> L1
```

<div class="kb-grid">
{% assign ordered_slugs = "storage,architecture,communication,verification,engineering" | split: "," %}
{% for slug in ordered_slugs %}
  {% assign topic = site.data.topics | where: "slug", slug | first %}
  {% if topic %}
  {% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}
  <div class="kb-card">
    <div>
      <div class="kb-card-badge">
        <span class="kb-layer-badge kb-layer-{{ topic.layer }}">{{ topic.layer }}</span>
        {{ topic.id }}
      </div>
      <div class="kb-card-title">
        <a href="{{ '/topics/#' | append: topic.slug | relative_url }}">{{ topic.layer_title }}</a>
      </div>
      <p class="kb-card-desc">{{ topic.description }}</p>
    </div>
    <div class="kb-card-meta">
      共 {{ topic_posts.size }} 篇 &middot; <a href="{{ '/topics/#' | append: topic.slug | relative_url }}">进入本层图谱 &rarr;</a>
    </div>
  </div>
  {% endif %}
{% endfor %}
  <div class="kb-card">
    <div>
      <div class="kb-card-badge">速查 · 检查表 · 模板</div>
      <div class="kb-card-title">
        <a href="{{ '/playbooks/' | relative_url }}">工程复用手册</a>
      </div>
      <p class="kb-card-desc">可直接复用到新项目的发布门禁、上板安全、AI Skill 分阶段配置、端到端 Bring-up、新工程蓝图与脱敏清单。</p>
    </div>
    <div class="kb-card-meta">
      7 套通用清单 &middot; <a href="{{ '/playbooks/' | relative_url }}">打开手册 &rarr;</a>
    </div>
  </div>
</div>

## 深度实战专题系列（5 篇）

{% assign deep_series = site.posts | where: "series", "嵌入式核心实战深度专题" | sort: "series_order" %}
<div class="kb-grid">
{% for post in deep_series %}
  {% assign p_cat = post.categories | first %}
  {% assign p_topic = site.data.topics | where: "id", p_cat | first %}
  <div class="kb-card kb-card-featured">
    <div>
      <div class="kb-card-badge">
        <span class="kb-layer-badge kb-layer-{{ p_topic.layer | default: 'L2' }}">{{ p_topic.layer | default: "专题" }}</span>
        专题 {{ post.series_order | default: forloop.index }} / {{ deep_series.size }}
      </div>
      <div class="kb-card-title">
        <a href="{{ post.url | relative_url }}">{{ post.short_title | default: post.title }}</a>
      </div>
      <p class="kb-card-desc">{{ post.summary }}</p>
    </div>
    <div class="kb-card-meta">
      <a href="{{ post.url | relative_url }}">阅读专题与图表 &rarr;</a>
    </div>
  </div>
{% endfor %}
</div>

## 全站字典式检索（共 {{ site.posts.size }} 篇）

<div class="kb-filter-bar">
  <div class="kb-search-row">
    <input id="kb-search-input" class="kb-search-input" type="search" placeholder="输入关键词实时筛选（如：双核、优先级反转、USB、HTML、Skill、Flash、CAN-FD）..." aria-label="检索文章">
    <span id="kb-search-count" class="kb-search-count">显示 {{ site.posts.size }} / {{ site.posts.size }} 篇</span>
  </div>
  <div class="kb-filter-chips" id="kb-filter-chips">
    <button type="button" class="kb-filter-btn is-active" data-layer="ALL">全部层</button>
    <button type="button" class="kb-filter-btn" data-layer="L1">L1 存储</button>
    <button type="button" class="kb-filter-btn" data-layer="L2">L2 实时与双核</button>
    <button type="button" class="kb-filter-btn" data-layer="L3">L3 通信与 USB</button>
    <button type="button" class="kb-filter-btn" data-layer="L4">L4 调试与测试</button>
    <button type="button" class="kb-filter-btn" data-layer="L5">L5 治理与 AI</button>
    <button type="button" class="kb-filter-btn" data-layer="SERIES">深度实战专题</button>
  </div>
</div>

<ul class="kb-post-list" id="kb-post-list">
{% for post in site.posts %}
  {% assign p_cat = post.categories | first %}
  {% assign p_topic = site.data.topics | where: "id", p_cat | first %}
  {% assign p_layer = post.layer | default: p_topic.layer | default: "L2" %}
  <li class="kb-post-item"
      data-layer="{{ p_layer }}"
      data-series="{% if post.series %}1{% else %}0{% endif %}"
      data-search="{{ post.title | downcase }} {{ post.summary | downcase }} {{ post.tags | join: ' ' | downcase }} {{ p_cat | downcase }} {{ p_layer | downcase }}">
    <div class="kb-post-head">
      <span class="kb-layer-badge kb-layer-{{ p_layer }}">{{ p_layer }}</span>
      <span class="kb-date">{{ post.date | date: "%Y-%m-%d" }}</span>
      {% for cat in post.categories %}
        {% assign topic_obj = site.data.topics | where: "id", cat | first %}
        {% if topic_obj %}
          <a class="kb-pill" href="{{ '/topics/#' | append: topic_obj.slug | relative_url }}">{{ cat }}</a>
        {% else %}
          <span class="kb-pill">{{ cat }}</span>
        {% endif %}
      {% endfor %}
      {% if post.series %}
        <span class="kb-tag-chip">专题 {{ post.series_order }}</span>
      {% endif %}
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

<script>
document.addEventListener('DOMContentLoaded', function () {
  var input = document.getElementById('kb-search-input');
  var countEl = document.getElementById('kb-search-count');
  var items = Array.prototype.slice.call(document.querySelectorAll('#kb-post-list .kb-post-item'));
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#kb-filter-chips .kb-filter-btn'));
  var activeLayer = 'ALL';

  function applyFilter() {
    var q = (input.value || '').trim().toLowerCase();
    var shown = 0;
    items.forEach(function (item) {
      var layerOk = activeLayer === 'ALL'
        || (activeLayer === 'SERIES' && item.dataset.series === '1')
        || item.dataset.layer === activeLayer;
      var textOk = !q || (item.dataset.search || '').indexOf(q) !== -1;
      if (layerOk && textOk) {
        item.classList.remove('is-hidden');
        shown++;
      } else {
        item.classList.add('is-hidden');
      }
    });
    countEl.textContent = '显示 ' + shown + ' / ' + items.length + ' 篇';
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      activeLayer = btn.dataset.layer || 'ALL';
      applyFilter();
    });
  });

  if (input) input.addEventListener('input', applyFilter);
});
</script>
