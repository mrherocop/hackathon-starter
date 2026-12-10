{
  description = "A basic development flake";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs { inherit system; };
    in
    {
      devShells.${system}.default = pkgs.mkShell {
        buildInputs = with pkgs; [
        python3
        python314Packages.fastapi
        python314Packages.uvicorn
        python314Packages.pydantic
        python314Packages.pytest
        python314Packages.hypothesis
        ];
      };
    };
}
