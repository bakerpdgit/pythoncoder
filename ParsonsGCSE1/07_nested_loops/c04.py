for row in range(4):
    line = ""
    for column in range(8):
        if (row + column) % 2 == 0:
            line = line + "#"
        else:
            line = line + "."
    print(line)
        if row + column % 2 == 0: #distractor
