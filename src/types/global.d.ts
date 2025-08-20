declare global {
  namespace NodeJS {
    interface ProcessEnv {
      // ------- Blockchain configurations -------
      DIFFICULTY: string; // Difficulty level for mining blocks

      // ------- API configurations -------
      API_PORT: string; // Port for the API server
      API_HOST: string; // Host for the API server

      // ------- Web interface configurations -------
      WEB_PORT: string; // Port for the web interface
      WEB_HOST: string; // Host for the web interface
    }
  }
}

export {};
