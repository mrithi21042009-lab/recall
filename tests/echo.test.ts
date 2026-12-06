import assert from "node:assert/strict";
import test from "node:test";
import { chunkPages } from "../src/lib/chunker";
import {
  buildDeterministicEmbedding,
  cosineSimilarity,
} from "../src/lib/embeddings";
import {
  extractDocumentContent,
  sanitizeFilename,
  splitTextByPageMarkers,
} from "../src/lib/extractor";
import {
  askEchoChat,
  deleteDocument,
  discoverForgottenKnowledge,
  getConnectionsGraph,
  getDashboardData,
  getDocumentDetails,
  ingestDocument,
  listDocuments,
  semanticSearch,
} from "../src/lib/repository";

test("splitTextByPageMarkers preserves explicit page boundaries", () => {
  const raw = `First page summary.\n--- Page 2 ---\nSecond page technical details.`;
  const pages = splitTextByPageMarkers(raw);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].pageNumber, 1);
  assert.match(pages[0].text, /First page summary/);
  assert.equal(pages[1].pageNumber, 2);
  assert.match(pages[1].text, /Second page technical details/);
});

test("chunkPages preserves page numbers and creates coherent chunks", () => {
  const pages = [
    { pageNumber: 1, text: "Paragraph one.\n\nParagraph two." },
    { pageNumber: 2, text: "A".repeat(1200) },
  ];
  const chunks = chunkPages(pages, 500, 80);
  assert.ok(chunks.length >= 4);
  assert.equal(chunks[0].pageNumber, 1);
  assert.equal(chunks[chunks.length - 1].pageNumber, 2);
});

test("deterministic embeddings rank related technical text higher than unrelated text", () => {
  const q = buildDeterministicEmbedding("repeated PostgreSQL database connection failures");
  const related = buildDeterministicEmbedding(
    "Project Orion experienced PostgreSQL database connection failures resolved by PgBouncer pooling"
  );
  const unrelated = buildDeterministicEmbedding(
    "Quarterly office catering menu and holiday schedule"
  );
  assert.ok(cosineSimilarity(q, related) > cosineSimilarity(q, unrelated));
});

test("sanitizeFilename strips unsafe path characters", () => {
  assert.equal(sanitizeFilename("../../evil file?.pdf"), "evil_file_.pdf");
});

test("demo repository provides labelled sample data across multiple projects", async () => {
  const dash = await getDashboardData();
  assert.equal(dash.status.demo_mode, true);
  assert.ok(dash.metrics.total_documents >= 4);
  assert.ok(dash.metrics.active_projects >= 4);
  assert.ok(dash.recent_documents.every((d) => d.is_demo === true));
});

test("ingestDocument extracts, chunks, summarizes, stores, and deletes cleanly", async () => {
  const content =
    "Project Zenith Decision: Decided to adopt connection pooling and circuit breakers.\n--- Page 2 ---\nImplemented retry jitter on page 2.";
  const extracted = await extractDocumentContent(
    Buffer.from(content, "utf-8"),
    "zenith_notes.txt",
    "text/plain"
  );
  const ingested = await ingestDocument({
    filename: extracted.filename,
    fileType: extracted.fileType,
    projectName: "Project Zenith",
    pages: extracted.pages,
    fullText: extracted.fullText,
  });

  assert.equal(ingested.document.project_name, "Project Zenith");
  assert.equal(ingested.document.is_demo, false);
  assert.ok(ingested.chunksCreated >= 2);
  assert.ok(ingested.eventsCreated >= 1);

  const details = await getDocumentDetails(ingested.document.id);
  assert.ok(details !== null);
  assert.equal(details.chunks.length, ingested.chunksCreated);

  const searchHits = await semanticSearch("Project Zenith circuit breakers", 3);
  assert.ok(searchHits.some((h) => h.document_id === ingested.document.id));

  const deleted = await deleteDocument(ingested.document.id);
  assert.equal(deleted, true);

  const docsAfter = await listDocuments();
  assert.ok(!docsAfter.some((d) => d.id === ingested.document.id));
});

test("askEchoChat returns grounded citations and admits when evidence is missing", async () => {
  const groundedTurn = await askEchoChat({
    conversationId: "00000000-0000-4000-8000-000000000001",
    question: "What were the major challenges in Project Alpha?",
  });
  assert.equal(groundedTurn.insufficient_evidence, false);
  assert.ok(groundedTurn.citations.length >= 1);
  assert.ok(
    groundedTurn.citations.some((c) => c.project_name === "Project Alpha")
  );

  const missingTurn = await askEchoChat({
    conversationId: "00000000-0000-4000-8000-000000000002",
    question: "What is the recipe for Martian basalt lasagna?",
  });
  assert.equal(missingTurn.insufficient_evidence, true);
  assert.equal(missingTurn.citations.length, 0);
  assert.match(missingTurn.answer, /could not find sufficient evidence/i);
});

test("discoverForgottenKnowledge links database connection failures to Project Orion solution", async () => {
  const result = await discoverForgottenKnowledge(
    "Our application is experiencing repeated database connection failures."
  );
  assert.ok(result.discoveries.length >= 1);
  assert.ok(
    result.discoveries.some(
      (d) =>
        d.historical_project === "Project Orion" &&
        /PgBouncer/i.test(d.previous_finding)
    )
  );
  assert.ok(result.discoveries[0].similarity_score > 0);
});

test("getConnectionsGraph includes cross-project historical solution links", async () => {
  const graph = await getConnectionsGraph();
  assert.ok(graph.projects.includes("Project Orion"));
  assert.ok(graph.projects.includes("Project Alpha"));
  assert.ok(
    graph.edges.some((e) => e.relation === "addresses_similar_issue")
  );
});
