Feature: React Interactive Islands and Legacy Cleanup in Zora Web
  As a driver using Zora Web
  I want all interactive surfaces to run on modular, reactive React islands inside Astro
  So that chat state, Garage Vault persistence, and character reactions stay predictable and maintainable without legacy dead code

  Scenario: Hydrate ZoraApp React island on the root route
    Given I navigate to "/"
    Then the ZoraApp React island hydrates with zero console or hydration errors
    And the ZoraStage component mounts ZoraCharacterEngine via refs without triggering React re-renders per frame
    And clicking the sidebar toggle dispatches "zora:open-sidebar" and opens SiteSidebar

  Scenario: Interact with GarageVaultDrawer and ChatComposer in React
    Given I am on "/"
    When I open the Garage Vault drawer, save a vehicle name, and close it with Escape
    Then the vehicle name persists in IndexedDB via useGarageVault
    And sending a prompt through ChatComposer posts to "/api/chat" and updates ChatStream reactively

  Scenario: Hydrate MiniChat React island on /acerca-de with ES/EN sync
    Given I navigate to "/acerca-de"
    When I toggle the language from ES to EN
    Then the MiniChat React island observes "data-lang" and updates its greeting, chips, placeholder, and status to English
    And submitting a question in MiniChat returns a live Gemma 4 response

  Scenario: Remove unused Tailwind and legacy landing assets
    Given the repository builds with "npm run build"
    Then Tailwind dependencies and unused legacy landing components and images are removed
    And "/manifesto", "/acerca-de", and "/" prerender cleanly with "@astrojs/cloudflare"
