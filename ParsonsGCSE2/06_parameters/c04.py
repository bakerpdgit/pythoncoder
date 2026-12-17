def dear(name):
    print("Dear " + name)
# start
def verse(phrase, name, dears, ending):
    print(phrase)
    for count in range(dears):
        dear(name)
    print(phrase)
    for count in range(dears - 1):
        dear(name)
    print(ending)
verse("There's a hole in my bucket", "Liza", 2, "A hole")
verse("Then mend it", "Henry", 3, "Mend it")
    print(name) #distractor
# end
