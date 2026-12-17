board = [["X", "O", "X"], ["O", "O", "O"], ["X", "X", " "]]
winner = ""
# start
for row in range(3):
    if board[row][0] == board[row][1] and board[row][1] == board[row][2] and board[row][0] != " ":
        winner = board[row][0]
if board[0][row] == board[1][row] and board[1][row] == board[2][row] and board[0][row] != " ": #distractor
# end
# start
if winner == "":
    print("No row has three in a line")
else:
    print(winner + " has three in a row")
# end
