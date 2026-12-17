board = [["X", "O", "X"], [" ", "X", "O"], ["O", " ", "X"]]
# start
for row in range(3):
    line = ""
    for column in range(3):
        line = line + board[row][column]
    print(line)
        line = line + board[column][row] #distractor
        line = "" #distractor
# end
