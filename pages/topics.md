---
layout: kb-page
title: 知识地图
permalink: /topics/
---

<p class="kb-lead">
全站文章按五大嵌入式工程支柱组织，每新增一篇文章仅需声明对应分类与摘要，本页自动聚合更新。
</p>

<div class="kb-tag-cloud">
{% for topic in site.data.topics %}
  {% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}
  <a class="kb-tag-chip" href="#{{ topic.slug }}">{{ topic.id }} ({{ topic_posts.size }})</a>
{% endfor %}
</div>

{% for topic in site.data.topics %}
{% assign topic_posts = site.posts | where_exp: "p", "p.categories contains topic.id" %}

<h2 id="{{ topic.slug }}">{{ topic.id }}</h2>

<div class="kb-section-note">
  <strong>覆盖范围</strong>：{{ topic.description }}<br>
  <strong>阅读路径</strong>：{{ topic.reading_order }}
</div>

{% if topic_posts.size > 0 %}
<ul class="kb-post-list">
  {% for post in topic_posts %}
  <li class="kb-post-item">
    <div class="kb-post-head">
      <span class="kb-date">{{ post.date | date: "%Y-%m-%d" }}</span>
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
<p>该专题尚在整理中。</p>
{% endif %}

{% endfor %}
