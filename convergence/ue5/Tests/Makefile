# Engine-free logic tests. Usage: make run   (from ue5/Tests)
CXX      ?= g++
CXXFLAGS ?= -std=c++20 -O1 -g -Wall -Wextra -Wpedantic -Wshadow -Werror
SRC_ROOT := ../Source/Convergence
INCLUDES := -I$(SRC_ROOT)/Public
LOGIC_SRC := $(wildcard $(SRC_ROOT)/Private/Logic/*.cpp)
BIN      := build/LogicTests

.PHONY: all run clean
all: $(BIN)

$(BIN): LogicTests.cpp $(LOGIC_SRC) $(wildcard $(SRC_ROOT)/Public/Logic/*.h)
	@mkdir -p build
	$(CXX) $(CXXFLAGS) $(INCLUDES) LogicTests.cpp $(LOGIC_SRC) -o $@

run: $(BIN)
	./$(BIN)

clean:
	rm -rf build
