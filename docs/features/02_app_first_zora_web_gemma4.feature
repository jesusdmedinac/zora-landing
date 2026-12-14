Feature: App-First Zora Web Experience with Gemma 4 and Local Garage Vault
  As a driver visiting zora.jesusdmedinac.com
  I want an instant, local-first web copilot with a living Zora character, multimodal chat, and transparent editorial pages
  So that I can ask vehicle questions, save my maintenance history locally, and understand Zora's philosophy without friction

  Scenario: Land directly into the App-First Zora Copilot with living ZoraCharacter
    Given a driver opens "/"
    Then the centered dark titanium app shell loads with zero console errors
    And ZoraStage renders the animated cyan tachometer arcs with a live state pill and pure-sine audio toggle

  Scenario: Chat with Gemma 4 and persist maintenance memories in IndexedDB Garage Vault
    Given the driver sends a vehicle maintenance message or photo
    When POST /api/chat calls Gemma 4 (gemma-4-26b-a4b-it)
    Then the empty intro hides immediately and Zora transitions to violet "Pensando" state
    And the plain-text reply renders while any proposed maintenance memory saves locally in IndexedDB
    And the driver can inspect, export JSON, close with Escape, or clear the Garage Vault

  Scenario: Read the bilingual Manifesto with automatic Dark and Light OS theme detection
    Given the driver opens "/manifesto" from the sidebar or intro link
    Then the Manifesto renders in Spanish by default with an ES/EN switcher and AUTO/DARK/LIGHT theme switcher
    And both Dark Titanium and Daylight Editorial themes pass WCAG AA contrast

  Scenario: Explore the aligned editorial About page with live mini chat
    Given the driver opens "/acerca-de" (or is redirected from "/en/")
    Then the editorial About page presents Zora's mission, creator card, direct links to "/" and "/manifesto", and a live Gemma 4 mini chat
    And legacy salvage-auction landing content is retired
