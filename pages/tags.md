---
layout: kb-page
title: 标签索引
permalink: /tags/
---

<p class="kb-lead">
按技术关键词跨专题检索全部文章，方便从具体机制（如故障注入、缓存一致性、定量模型、AI 辅助开发）切入阅读。
</p>

{% assign sorted_tags = site.tags | sort %}

<div class="kb-tag-cloud">
{% for tag in sorted_tags %}
  <a class="kb-tag-chip" href="#{{ tag[0] }}">#{{ tag[0] }} ({{ tag[1].size }})</a>
{% endfor %}
</div>

{% for tag in sorted_tags %}
<h3 id="{{ tag[0] }}">#{{ tag[0] }}</h3>
<ul class="kb-post-list">
  {% for post in tag[1] %}
  <li class="kb-post-item">
    <div class="kb-post-head">
      <span class="kb-date">{{ post.date | date: "%Y-%m-%d" }}</span>
      {% for cat in post.categories %}
        <span class="kb-pill">{{ cat }}</span>
      {% endfor %}
    </div>
    <div class="kb-post-title">
      <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
    </div>
  </li>
  {% endfor %}
</ul>
{% endfor %}
